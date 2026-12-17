class CoursePurchase {
  final String id;
  final String clientId;
  final String courseId; // Use String for course ID
  final DateTime purchaseDate;

  CoursePurchase({
    required this.id,
    required this.clientId,
    required this.courseId,
    required this.purchaseDate,
  });

  factory CoursePurchase.fromJson(Map<String, dynamic> json) {
    return CoursePurchase(
      id: json['id'] as String? ?? '', // Use empty string if null
      clientId: json['clientId'] as String? ?? '', // Use empty string if null
      courseId: json['course'] as String? ?? '', // Use empty string if null
      purchaseDate: json['purchaseDate'] != null
          ? DateTime.parse(json['purchaseDate'] as String)
          : DateTime.now(), // Use current date if null
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'clientId': clientId,
      'course': courseId, // Use courseId
      'purchaseDate': purchaseDate.toIso8601String(),
    };
  }
}
