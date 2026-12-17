import 'package:business_titans/Features/Auth/model/client.dart';
import 'package:business_titans/services/api.dart';
import 'package:business_titans/services/auth.dart';
import 'package:flutter/material.dart';

/// The signed-in member: profile, earnings, network and withdrawals.
class ClientProvider extends ChangeNotifier {
  Client _client = Client.empty();
  Earnings _earnings = const Earnings();
  NetworkStats _stats = const NetworkStats();
  bool _isLoading = false;
  bool _initialized = false;
  bool _initializing = false;
  DateTime? _lastRefresh;
  static const _refreshCooldown = Duration(seconds: 30);

  Client get client => _client;
  String? get clientId => _client.isEmpty ? null : _client.id;
  Earnings get earnings => _earnings;
  NetworkStats get networkStats => _stats;
  bool get isLoading => _isLoading;
  bool get isUserLoaded => !_client.isEmpty;
  bool get isSignedIn => Api.hasSession && !_client.isEmpty;

  /// Called when the server ends the session (expired / revoked elsewhere).
  VoidCallback? onSignedOut;

  ClientProvider() {
    Api.onSessionExpired = () {
      if (_client.isEmpty) return;
      _reset();
      notifyListeners();
      AuthService.clearAll();
      onSignedOut?.call();
    };
  }

  /// Restores the saved session. Without network the cached profile is used;
  /// only a definite "session invalid" from the server signs the member out.
  Future<void> initialize() async {
    if (_initialized || _initializing) return;
    _initializing = true;
    try {
      await Api.loadSession();
      if (!Api.hasSession) {
        _client = Client.empty();
        return;
      }
      final cached = await AuthService.getUserData();
      if (cached != null) _client = cached;
      try {
        await _loadAll();
      } on ApiException catch (e) {
        if (!e.isNetwork && (e.status == 401 || !Api.hasSession)) {
          await AuthService.clearAll();
          _reset();
        }
      }
    } catch (e) {
      debugPrint('Initialization error: $e');
    } finally {
      _initializing = false;
      _initialized = true;
      notifyListeners();
    }
  }

  /// Called right after login/registration (tokens already saved).
  Future<void> signedIn(Map<String, dynamic> user) async {
    if (user.isNotEmpty) _client = Client.fromJson(user);
    _initialized = true;
    notifyListeners();
    try {
      await _loadAll();
    } catch (_) {}
    notifyListeners();
  }

  Future<void> _loadAll() async {
    final me = await Api.get('/me');
    _client = Client.fromJson(Map<String, dynamic>.from(me as Map));
    await AuthService.persistUserData(_client);
    _lastRefresh = DateTime.now();
    await Future.wait([_loadEarnings(), _loadStats()]);
  }

  Future<void> _loadEarnings() async {
    try {
      final e = await Api.get('/me/earnings');
      if (e is Map) _earnings = Earnings.fromJson(Map<String, dynamic>.from(e));
    } catch (_) {}
  }

  Future<void> _loadStats() async {
    try {
      final s = await Api.get('/me/network/stats');
      if (s is Map) _stats = NetworkStats.fromJson(Map<String, dynamic>.from(s));
    } catch (_) {}
  }

  Future<void> getUserData() => refreshUserData(force: true);

  /// Reloads profile, earnings and network numbers. Skipped if done in the
  /// last 30 s unless [force].
  Future<void> refreshUserData({bool force = false}) async {
    if (!isSignedIn) return;
    if (!force && _lastRefresh != null && DateTime.now().difference(_lastRefresh!) < _refreshCooldown) return;
    _isLoading = true;
    notifyListeners();
    try {
      await _loadAll();
    } catch (e) {
      debugPrint('Error refreshing user data: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  // ---------------- network ----------------

  /// Direct members of [nodeId] (or of the member when null), one page at a time.
  Future<Paged<NetworkNode>> fetchNetwork({String? nodeId, int page = 1, int pageSize = 30, String? query}) async {
    final data = await Api.get(nodeId == null ? '/me/network' : '/me/network/$nodeId',
        query: {'page': page, 'pageSize': pageSize, 'q': query});
    return Paged.parse(data, NetworkNode.fromJson);
  }

  // ---------------- withdrawals ----------------

  /// Sends a withdrawal request; the amount is held from the balance at once.
  Future<void> requestWithdrawal({
    required String fullName,
    required String ripNumber,
    required String key,
    required String address,
    required int amount,
  }) async {
    await Api.post('/me/withdrawals', {
      'amount': amount,
      'fullName': fullName.trim(),
      'ripNumber': ripNumber.replaceAll(RegExp(r'\s'), ''),
      'ripKey': key.trim(),
      'address': address.trim(),
    });
    await refreshUserData(force: true);
  }

  Future<List<Withdrawal>> fetchWithdrawals() async {
    final data = await Api.get('/me/withdrawals', query: {'pageSize': 50});
    return Paged.parse(data, Withdrawal.fromJson).items;
  }

  // ---------------- profile ----------------

  /// Saves a new avatar URL (already uploaded) on the profile.
  Future<void> updateProfilePicture(String url) async {
    _client = await AuthService.updateProfile(avatarUrl: url);
    notifyListeners();
  }

  void applyUpdatedClient(Client client) {
    _client = client;
    _lastRefresh = DateTime.now();
    notifyListeners();
  }

  void _reset() {
    _client = Client.empty();
    _earnings = const Earnings();
    _stats = const NetworkStats();
    _isLoading = false;
    _lastRefresh = null;
  }

  /// Signs out: revokes the session, clears the stored profile and state.
  Future<void> logout() async {
    await AuthService.clearAll();
    _reset();
    _initialized = false;
    _initializing = false;
    notifyListeners();
  }
}
