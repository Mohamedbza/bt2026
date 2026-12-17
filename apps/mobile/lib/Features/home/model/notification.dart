/// A notification from `GET /v1/me/notifications`.
class Notification {
  final String id;
  final String title;
  final String message;
  final DateTime createdAt;
  final DateTime? readAt;

  const Notification({
    required this.id,
    required this.title,
    required this.message,
    required this.createdAt,
    this.readAt,
  });

  bool get unread => readAt == null;

  factory Notification.fromJson(Map<String, dynamic> j) => Notification(
        id: '${j['id'] ?? ''}',
        title: '${j['title'] ?? ''}',
        message: '${j['message'] ?? ''}',
        createdAt: DateTime.tryParse('${j['createdAt']}') ?? DateTime.now(),
        readAt: j['readAt'] == null ? null : DateTime.tryParse('${j['readAt']}'),
      );
}
