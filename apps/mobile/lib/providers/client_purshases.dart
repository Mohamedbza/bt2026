import 'package:business_titans/Features/course/model/course.dart';
import 'package:business_titans/Features/library/model/purshases.dart';
import 'package:business_titans/services/api.dart';
import 'package:business_titans/services/orders.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';

/// The member's library (approved course orders) and pending course orders.
class CoursePurchaseProvider with ChangeNotifier {
  List<CoursePurchase> _coursePurchases = [];
  final Map<String, Course> _courseDetails = {};
  Set<String> _pending = {};
  bool _isLoading = false;
  String? _errorMessage;

  List<CoursePurchase> get coursePurchases => _coursePurchases;
  Map<String, Course> get courseDetails => _courseDetails;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;

  bool owns(String courseId) => _courseDetails.containsKey(courseId);
  bool isPending(String courseId) => _pending.contains(courseId);

  /// [context] is kept for the call sites; the session identifies the member.
  Future<void> fetchCoursePurchases([BuildContext? context]) async {
    if (!Api.hasSession) return;
    _isLoading = true;
    Future.microtask(notifyListeners);
    try {
      final results = await Future.wait([
        Api.get('/me/library', query: {'pageSize': 100}),
        Orders.mine(status: 'PENDING', track: 'COURSE'),
      ]);
      final owned = Paged.parse(results[0], Course.fromJson).items;
      _courseDetails
        ..clear()
        ..addEntries(owned.map((c) => MapEntry(c.id, c)));
      _coursePurchases = [
        for (final c in owned) CoursePurchase(id: c.id, clientId: '', courseId: c.id, purchaseDate: c.purchasedAt ?? DateTime.now()),
      ];
      _pending = {for (final o in results[1] as List<MyOrder>) if (o.courseId != null) o.courseId!};
      _errorMessage = null;
    } catch (e) {
      _errorMessage = ApiException.from(e).message;
    } finally {
      _isLoading = false;
      Future.microtask(notifyListeners);
    }
  }

  void markPending(String courseId) {
    _pending = {..._pending, courseId};
    notifyListeners();
  }

  /// Videos of an owned course: signed storage links from the API, or the
  /// course's legacy video list for courses still hosted on the old site.
  Future<List<CourseVideo>> fetchVideos(String courseId) async {
    final data = await Api.get('/me/library/${Uri.encodeComponent(courseId)}');
    final m = data is Map ? data : const {};
    if (m['videos'] is List) {
      return [
        for (final v in (m['videos'] as List).whereType<Map>()) CourseVideo('${v['name'] ?? ''}', '${v['url'] ?? ''}'),
      ];
    }
    final legacy = '${m['contentUrl'] ?? ''}';
    if (!legacy.startsWith('https://')) return const [];
    try {
      final r = await http.get(Uri.parse(legacy)).timeout(Api.timeout);
      final list = jsonDecode(utf8.decode(r.bodyBytes));
      final items = list is Map ? (list['videos'] ?? list['files'] ?? const []) : list;
      return [
        for (final v in (items is List ? items : const []))
          if (v is Map && v['url'] != null) CourseVideo('${v['name'] ?? v['title'] ?? ''}', '${v['url']}')
          else if (v is String) CourseVideo(v.split('/').last, v),
      ];
    } catch (_) {
      throw ApiException('تعذر تحميل فيديوهات الدورة، تحقق من الإنترنت.');
    }
  }

  void reset() {
    _coursePurchases = [];
    _courseDetails.clear();
    _pending = {};
    _errorMessage = null;
    _isLoading = false;
    notifyListeners();
  }
}

