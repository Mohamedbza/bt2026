/// A course from `GET /v1/courses`. [contentUrl] and [purchasedAt] are only
/// filled for courses in the member's library (`GET /v1/me/library`).
class Course {
  final String id;
  final String title;
  final int price;
  final String imageUrl;
  final String description;
  final String author;
  final double rating;
  final int episodes;
  final double totalHours;
  final String category;
  final String? contentUrl;
  final DateTime? purchasedAt;

  const Course({
    required this.id,
    required this.title,
    required this.price,
    this.imageUrl = '',
    this.description = '',
    this.author = '',
    this.rating = 0,
    this.episodes = 0,
    this.totalHours = 0,
    this.category = '',
    this.contentUrl,
    this.purchasedAt,
  });

  // Names kept from the old model.
  String get urlPicture => imageUrl;
  int get episodesNumber => episodes;

  factory Course.fromJson(Map<String, dynamic> j) => Course(
        id: '${j['id'] ?? ''}',
        title: '${j['title'] ?? ''}',
        price: j['price'] is num ? (j['price'] as num).toInt() : 0,
        imageUrl: '${j['imageUrl'] ?? ''}',
        description: '${j['description'] ?? ''}',
        author: '${j['author'] ?? ''}',
        rating: j['rating'] is num ? (j['rating'] as num).toDouble() : 0,
        episodes: j['episodes'] is num ? (j['episodes'] as num).toInt() : 0,
        totalHours: j['totalHours'] is num ? (j['totalHours'] as num).toDouble() : 0,
        category: '${j['category'] ?? ''}',
        contentUrl: j['contentUrl'] is String ? j['contentUrl'] : null,
        purchasedAt: j['purchasedAt'] == null ? null : DateTime.tryParse('${j['purchasedAt']}'),
      );
}

/// A video of a course the member owns.
class CourseVideo {
  final String name;
  final String url;
  const CourseVideo(this.name, this.url);
}
