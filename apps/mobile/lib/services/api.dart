import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:business_titans/utilities/constants.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

/// Client for the Business Titans API (NestJS, `/v1`).
///
/// - Short-lived access token + rotating refresh token, both in secure storage.
/// - A 401 refreshes the session once (single flight) and retries the call.
/// - Every call returns the decoded JSON body or throws [ApiException] with a
///   message in Arabic that can be shown as is.
class Api {
  Api._();

  static const _accessKey = 'bt.access';
  static const _refreshKey = 'bt.refresh';
  static const _legacyKey = 'x-auth-token'; // token of the old Express server
  static const _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );
  static const timeout = Duration(seconds: 25);

  static String get base => '${Constants.uri}/v1';

  static String? _access;
  static String? _refresh;

  /// Called when the session cannot be refreshed any more (signed out elsewhere,
  /// expired, revoked). The app resets its state and shows the login screen.
  static void Function()? onSessionExpired;

  static bool get hasSession => (_refresh ?? '').isNotEmpty;

  // ---------------- session storage ----------------

  static Future<void> loadSession() async {
    try {
      _access = await _storage.read(key: _accessKey);
      _refresh = await _storage.read(key: _refreshKey);
    } catch (_) {
      _access = _refresh = null;
    }
    // Tokens of the old server are useless with the new API: drop them so the
    // member simply signs in again (passwords were migrated).
    try {
      await _storage.delete(key: _legacyKey);
    } catch (_) {}
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_legacyKey);
  }

  static Future<void> saveSession(String access, String refresh) async {
    _access = access;
    _refresh = refresh;
    try {
      await _storage.write(key: _accessKey, value: access);
      await _storage.write(key: _refreshKey, value: refresh);
    } catch (_) {
      // keep it in memory for this run at least
    }
  }

  static Future<void> clearSession() async {
    _access = _refresh = null;
    try {
      await _storage.delete(key: _accessKey);
      await _storage.delete(key: _refreshKey);
    } catch (_) {}
  }

  static String? get refreshToken => _refresh;

  // ---------------- requests ----------------

  static Uri uri(String path, [Map<String, dynamic>? query]) {
    final u = Uri.parse('$base$path');
    if (query == null) return u;
    return u.replace(queryParameters: {
      for (final e in query.entries)
        if (e.value != null && '${e.value}'.isNotEmpty) e.key: '${e.value}',
    });
  }

  static Map<String, String> _headers(bool json) => {
        if (json) 'Content-Type': 'application/json; charset=UTF-8',
        'Accept': 'application/json',
        if ((_access ?? '').isNotEmpty) 'Authorization': 'Bearer $_access',
      };

  static Future<dynamic> get(String path, {Map<String, dynamic>? query}) =>
      _send('GET', path, query: query);
  static Future<dynamic> post(String path, [Object? body]) => _send('POST', path, body: body ?? const {});
  static Future<dynamic> patch(String path, Object body) => _send('PATCH', path, body: body);
  static Future<dynamic> delete(String path) => _send('DELETE', path);

  static Future<dynamic> _send(String method, String path,
      {Object? body, Map<String, dynamic>? query, bool retried = false}) async {
    final hadToken = (_access ?? '').isNotEmpty;
    http.Response r;
    try {
      final req = http.Request(method, uri(path, query))..headers.addAll(_headers(body != null));
      if (body != null) req.body = jsonEncode(body);
      r = await http.Response.fromStream(await req.send().timeout(timeout)).timeout(timeout);
    } on TimeoutException {
      throw ApiException('انتهت مهلة الاتصال، تحقق من الإنترنت وحاول مجددًا.', code: 'TIMEOUT');
    } catch (_) {
      throw ApiException('لا يوجد اتصال بالإنترنت.', code: 'NETWORK');
    }

    if (r.statusCode == 401 && !retried && hasSession && !path.startsWith('/auth/')) {
      if (await _refreshSession()) return _send(method, path, body: body, query: query, retried: true);
      if (hadToken) _expired();
    }
    if (r.statusCode < 200 || r.statusCode >= 300) throw ApiException.fromResponse(r);
    if (r.statusCode == 204 || r.bodyBytes.isEmpty) return null;
    return decode(r);
  }

  static Future<bool>? _refreshing;

  static Future<bool> _refreshSession() => _refreshing ??= () async {
        try {
          final rt = _refresh;
          if (rt == null || rt.isEmpty) return false;
          final r = await http
              .post(uri('/auth/refresh'), headers: _headers(true), body: jsonEncode({'refreshToken': rt}))
              .timeout(timeout);
          if (r.statusCode == 200) {
            final t = decode(r);
            if (t is Map && t['accessToken'] is String && t['refreshToken'] is String) {
              await saveSession(t['accessToken'], t['refreshToken']);
              return true;
            }
          }
          // Only a definite "no" from the server ends the session; network
          // trouble keeps it for the next try.
          if (r.statusCode == 401 || r.statusCode == 400) {
            await clearSession();
          }
          return false;
        } catch (_) {
          return false;
        } finally {
          Future.microtask(() => _refreshing = null);
        }
      }();

  static void _expired() {
    if (hasSession) return; // refresh failed for a network reason only
    onSessionExpired?.call();
  }

  /// Uploads a file straight to storage (presigned URL) and returns its URL,
  /// ready to send with an order or the profile.
  static Future<String> upload(Uint8List bytes, String contentType, String purpose) async {
    final s = await post('/uploads/sign', {'purpose': purpose, 'contentType': contentType, 'size': bytes.length});
    if (s is! Map || s['uploadUrl'] is! String || s['url'] is! String) {
      throw ApiException('تعذر رفع الملف، حاول مجددًا.');
    }
    final headers = <String, String>{
      for (final e in ((s['headers'] as Map?) ?? const {}).entries) '${e.key}': '${e.value}',
    };
    headers.putIfAbsent('Content-Type', () => contentType);
    try {
      final r = await http.put(Uri.parse(s['uploadUrl']), headers: headers, body: bytes).timeout(const Duration(seconds: 120));
      if (r.statusCode < 200 || r.statusCode >= 300) throw ApiException('تعذر رفع الملف، حاول مجددًا.');
    } on ApiException {
      rethrow;
    } on TimeoutException {
      throw ApiException('انتهت مهلة رفع الملف، تحقق من الإنترنت وحاول مجددًا.');
    } catch (_) {
      throw ApiException('تعذر رفع الملف، تحقق من الإنترنت.');
    }
    return s['url'];
  }

  static dynamic decode(http.Response r) {
    try {
      return jsonDecode(utf8.decode(r.bodyBytes));
    } catch (_) {
      return null;
    }
  }
}

/// A failed call, with a message ready to show to the member.
class ApiException implements Exception {
  final String message;
  final int? status;
  final String? code;
  ApiException(this.message, {this.status, this.code});

  static const _byCode = {
    'INVALID_CREDENTIALS': 'رقم الهاتف أو كلمة المرور غير صحيحة.',
    'ACCOUNT_DISABLED': 'هذا الحساب موقوف. تواصل مع الدعم.',
    'PHONE_TAKEN': 'رقم الهاتف مسجّل مسبقًا.',
    'EMAIL_TAKEN': 'البريد الإلكتروني مسجّل مسبقًا.',
    'INVALID_SPONSOR': 'رمز الإحالة غير صحيح.',
    'INVALID_CODE': 'الرمز غير صحيح أو انتهت صلاحيته.',
    'WRONG_PASSWORD': 'كلمة المرور الحالية غير صحيحة.',
    'INVALID_REFRESH': 'انتهت الجلسة، الرجاء تسجيل الدخول من جديد.',
    'INVALID_TOKEN': 'انتهت الجلسة، الرجاء تسجيل الدخول من جديد.',
    'NO_TOKEN': 'الرجاء تسجيل الدخول.',
    'RATE_LIMITED': 'محاولات كثيرة، انتظر قليلًا ثم حاول مجددًا.',
    'INSUFFICIENT_BALANCE': 'المبلغ أكبر من رصيدك المتاح.',
    'BELOW_MINIMUM': 'المبلغ أقل من الحد الأدنى للسحب.',
    'WITHDRAWAL_PENDING': 'لديك طلب سحب قيد المراجعة بالفعل.',
    'ALREADY_OWNED': 'هذه الدورة موجودة في مكتبتك بالفعل.',
    'ORDER_PENDING': 'لديك طلب شراء لهذه الدورة قيد المراجعة.',
    'ACCOUNT_LOCKED': 'محاولات خاطئة كثيرة. انتظر بضع دقائق أو استرجع كلمة السر.',
    'SESSION_ENDED': 'انتهت الجلسة. سجّل الدخول من جديد.',
    'RENEWAL_TOO_EARLY': 'يمكن التجديد خلال آخر 30 يومًا من الاشتراك.',
    'ALREADY_SUBMITTED': 'تم إرسال هذا الإيصال مع طلب سابق. تابع حالة طلبك.',
    'RECEIPT_REUSED': 'هذا الإيصال مستعمل في طلب آخر. أرفق إيصال التحويل الخاص بهذا الطلب.',
    'RETRY': 'الخادم مشغول، حاول مجددًا بعد لحظات.',
    'PAYLOAD_TOO_LARGE': 'الملف أو البيانات كبيرة جدًا.',
    'DUPLICATE_COURSE': 'الدورة مكررة في السلة.',
    'ITEM_NOT_FOUND': 'هذا العنصر لم يعد متاحًا.',
    'OUT_OF_STOCK': 'الكمية المطلوبة غير متوفرة.',
    'SHIPPING_REQUIRED': 'أدخل عنوان التوصيل.',
    'NOT_CANCELLABLE': 'لا يمكن إلغاء هذا الطلب.',
    'NOT_OWNED': 'هذه الدورة ليست في مكتبتك.',
    'NOT_IN_NETWORK': 'هذا العضو ليس في شبكتك.',
    'FILE_TOO_LARGE': 'الملف كبير جدًا (الحد 10 ميغابايت).',
    'INVALID_FILE_TYPE': 'نوع الملف غير مدعوم. اختر صورة.',
    'INVALID_UPLOAD': 'تعذر استعمال الملف المرفوع، أعد رفعه.',
    'UPLOADS_DISABLED': 'رفع الملفات غير متاح حاليًا.',
    'NOT_FOUND': 'العنصر غير موجود.',
  };

  static const _byField = {
    'phone': 'رقم الهاتف غير صحيح.',
    'password': 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.',
    'newPassword': 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.',
    'email': 'البريد الإلكتروني غير صحيح.',
    'username': 'الاسم يجب أن يكون حرفين على الأقل.',
    'sponsorCode': 'رمز الإحالة مطلوب.',
    'ripNumber': 'رقم الحساب (RIP) غير صحيح.',
    'ripKey': 'مفتاح RIP يتكون من رقمين.',
    'fullName': 'الاسم الكامل قصير جدًا.',
    'address': 'العنوان قصير جدًا.',
    'amount': 'المبلغ غير صحيح.',
    'code': 'الرمز يتكون من 6 أرقام.',
    'identifier': 'أدخل البريد الإلكتروني أو رقم الهاتف.',
    'shippingAddress': 'العنوان طويل جدًا.',
  };

  factory ApiException.fromResponse(http.Response r) {
    final body = Api.decode(r);
    final code = body is Map ? '${body['code'] ?? ''}' : '';
    String? msg = _byCode[code];
    if (msg == null && body is Map && body['issues'] is List) {
      for (final i in body['issues']) {
        final path = i is Map && i['path'] is List && (i['path'] as List).isNotEmpty ? '${(i['path'] as List).first}' : '';
        if (_byField.containsKey(path)) {
          msg = _byField[path];
          break;
        }
      }
      msg ??= 'تحقق من المعلومات المدخلة.';
    }
    msg ??= switch (r.statusCode) {
      401 => 'انتهت الجلسة، الرجاء تسجيل الدخول من جديد.',
      403 => 'غير مسموح بهذه العملية.',
      404 => 'العنصر غير موجود.',
      413 => 'الملف كبير جدًا.',
      429 => 'محاولات كثيرة، انتظر قليلًا ثم حاول مجددًا.',
      >= 500 => 'الخادم غير متاح حاليًا، حاول بعد قليل.',
      _ => 'تعذر إتمام العملية (${r.statusCode}).',
    };
    return ApiException(msg, status: r.statusCode, code: code.isEmpty ? null : code);
  }

  factory ApiException.from(Object e) =>
      e is ApiException ? e : ApiException('حدث خطأ غير متوقع، حاول مجددًا.');

  bool get isNetwork => code == 'NETWORK' || code == 'TIMEOUT';

  @override
  String toString() => message;
}

/// A page of results: `{items, total, page, pageSize}`.
class Paged<T> {
  final List<T> items;
  final int total;
  final int page;
  final int pageSize;
  const Paged(this.items, this.total, this.page, this.pageSize);
  bool get hasMore => page * pageSize < total;

  static Paged<T> parse<T>(dynamic data, T Function(Map<String, dynamic>) item) {
    final m = data is Map ? data : const {};
    final list = (m['items'] is List ? m['items'] as List : const [])
        .whereType<Map>()
        .map((e) => item(Map<String, dynamic>.from(e)))
        .toList();
    int n(dynamic v, int d) => v is num ? v.toInt() : d;
    return Paged(list, n(m['total'], list.length), n(m['page'], 1), n(m['pageSize'], list.length));
  }
}
