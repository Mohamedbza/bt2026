import 'package:business_titans/Features/course/model/course.dart';
import 'package:business_titans/services/api.dart';
import 'package:flutter/material.dart';

/// Public course catalogue (`GET /v1/courses`, at most a few dozen courses).
class CourseProvider with ChangeNotifier {
  List<Course> _courses = [];
  List<Course> _filteredCourses = [];
  bool _isLoading = false;
  String _errorMessage = '';
  DateTime? _fetchedAt;

  List<Course> get courses => _courses;
  List<Course> get filteredCourses => _filteredCourses;
  bool get isLoading => _isLoading;
  String get errorMessage => _errorMessage;

  /// Loads the course list; cached for 10 minutes unless [force].
  Future<void> fetchCourses({bool force = false}) async {
    if (!force && _courses.isNotEmpty && _fetchedAt != null &&
        DateTime.now().difference(_fetchedAt!) < const Duration(minutes: 10)) {
      return;
    }
    _isLoading = true;
    _errorMessage = '';
    notifyListeners();
    try {
      _courses = Paged.parse(await Api.get('/courses', query: {'pageSize': 100}), Course.fromJson).items;
      _fetchedAt = DateTime.now();
    } catch (e) {
      _errorMessage = ApiException.from(e).message;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  void searchCourses(String query) {
    final q = query.trim().toLowerCase();
    _filteredCourses = q.isEmpty
        ? []
        : _courses.where((c) => c.title.toLowerCase().contains(q) || c.author.toLowerCase().contains(q)).toList();
    notifyListeners();
  }
}
