import 'package:business_titans/Features/home/model/notification.dart';
import 'package:business_titans/services/api.dart';
import 'package:flutter/foundation.dart';

/// Notifications of the signed-in member. Read state lives on the server, so
/// the badge is the same on every device.
class NotificationProvider with ChangeNotifier {
  List<Notification> _notifications = [];
  int _unread = 0;
  bool _isLoading = false;
  String? _error;

  List<Notification> get notifications => _notifications;
  bool get isLoading => _isLoading;
  String? get error => _error;
  int get unreadCount => _unread;
  bool isUnread(Notification n) => n.unread;

  /// [clientId] is kept for the call sites; the server reads it from the session.
  Future<void> fetchNotifications([String? clientId]) async {
    if (!Api.hasSession) return;
    _isLoading = true;
    _error = null;
    Future.microtask(notifyListeners);
    try {
      final data = await Api.get('/me/notifications', query: {'pageSize': 50});
      _notifications = Paged.parse(data, Notification.fromJson).items;
      _unread = data is Map && data['unread'] is num ? (data['unread'] as num).toInt() : _notifications.where((n) => n.unread).length;
    } catch (e) {
      _error = ApiException.from(e).message;
    } finally {
      _isLoading = false;
      Future.microtask(notifyListeners);
    }
  }

  /// Call when the member leaves the notifications page.
  Future<void> markAllSeen() async {
    if (_unread == 0) return;
    _unread = 0;
    _notifications = [
      for (final n in _notifications)
        n.unread ? Notification(id: n.id, title: n.title, message: n.message, createdAt: n.createdAt, readAt: DateTime.now()) : n,
    ];
    notifyListeners();
    try {
      await Api.post('/me/notifications/read');
    } catch (_) {}
  }

  Future<void> deleteAllNotifications([String? clientId]) async {
    await Api.delete('/me/notifications');
    _notifications = [];
    _unread = 0;
    notifyListeners();
  }

  void reset() {
    _notifications = [];
    _unread = 0;
    _error = null;
    _isLoading = false;
    notifyListeners();
  }
}
