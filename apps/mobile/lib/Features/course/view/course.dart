import 'package:business_titans/common/ui.dart';
import 'dart:math';
import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/course/model/course.dart';
import 'package:business_titans/Features/course/view/course_detailed.dart';
import 'package:business_titans/Features/course/view/course_search.dart';
import 'package:business_titans/common/navbarfreelancer.dart'; 
import 'package:business_titans/providers/course_provider.dart';  
import 'package:flutter/material.dart';
import 'package:flutter/services.dart'; 
import 'package:provider/provider.dart';
import 'package:shimmer/shimmer.dart';
import 'package:cached_network_image/cached_network_image.dart';

class ExploreCourses extends StatefulWidget {
  const ExploreCourses({super.key});

  @override
  State<ExploreCourses> createState() => _ExploreCoursesState();
}

class _ExploreCoursesState extends State<ExploreCourses> {
  final TextEditingController _searchController = TextEditingController();
  final List<Course> _filteredCourses = [];

  @override
  void initState() {
    super.initState();
    Future.microtask(() => Provider.of<CourseProvider>(context, listen: false).fetchCourses());
    _searchController.addListener(_filterCourses);
    
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

void _filterCourses() {
  final query = _searchController.text;
  final courseProvider = Provider.of<CourseProvider>(context, listen: false);
  
  courseProvider.searchCourses(query);
}


  @override
  Widget build(BuildContext context) {
    final courseProvider = Provider.of<CourseProvider>(context); 
    final coursesToShow = _searchController.text.isEmpty ? courseProvider.courses : _filteredCourses;
   
    // Purple behind the status bar; the page scrolls below it instead of
    // under the clock and battery icons.
    return Scaffold( backgroundColor: white,
     bottomNavigationBar:  customBottomNavigationBar(context,2), 
     
      body: ColoredBox(color: maincolor, child: SafeArea(bottom: false, child: ColoredBox(color: white, child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [ 
             Header(),
            CoursesContent(courseProvider: courseProvider, coursesToShow: coursesToShow), 
            const SizedBox(height: 16),
           ],
        ),
      )))),
    );
  }
  
  
}

class CoursesContent extends StatelessWidget {
  const CoursesContent({
    super.key,
    required this.courseProvider,
    required this.coursesToShow,
  });

  final CourseProvider courseProvider;
  final List<Course> coursesToShow;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            "الأشهر",
            style: TextStyle(
              fontFamily: "beiruti",
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: Colors.black87,
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: MediaQuery.of(context).size.width,
            // image 270 + title (2 lines) + author + price; grows with the system text size
            height: 292 + 82 * MediaQuery.textScalerOf(context).scale(1),
            child: courseProvider.isLoading
                ? _buildPopularCoursesShimmer()
                : ListView.builder(
                    scrollDirection: Axis.horizontal,
                    itemCount: min(coursesToShow.length, 4),
                    itemBuilder: (context, index) {
                      final course = coursesToShow[index];
                      return _buildPopularCourseCard(course, context);
                    },
                  ),
          ), 
          const Text(
            "الأحدث",
            style: TextStyle(
              fontFamily: "beiruti",
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: Colors.black87,
            ),
          ), 
          SizedBox(
            width: MediaQuery.of(context).size.width,
            child: courseProvider.isLoading
                ? _buildLatestCoursesShimmer()
                : ListView.builder(
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    padding: const EdgeInsets.only(top: 8),
                    itemCount: coursesToShow.length,
                    itemBuilder: (context, index) {
                      final reversedCourses = coursesToShow.reversed.toList();
                      final course = reversedCourses[index];
                      return _buildLatestCourseCard(course, context);
                    },
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildPopularCourseCard(Course course, BuildContext context) {
    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => CourseInfo(course: course),
          ),
        );
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12.0),
              child: CachedNetworkImage(
                imageUrl: course.urlPicture,
                width: 150,
                height: 270,
                fit: BoxFit.cover,
                placeholder: (context, url) => Container(
                  width: 150,
                  height: 270,
                  color: Colors.grey[200],
                  child: const Center(child: CircularProgressIndicator()),
                ),
                errorWidget: (context, url, error) => Container(
                  width: 150,
                  height: 270,
                  color: Colors.grey[200],
                  child: Icon(Icons.broken_image, size: 48, color: Colors.grey),
                ),
              ),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: 150,
              child: Text(
                course.title,
                textAlign: TextAlign.start,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontFamily: "Beiruti",
                  fontWeight: FontWeight.bold,
                  fontSize: 15,
                  color: Colors.black87,
                ),
              ),
            ),
            SizedBox(
              width: 150,
              child: Text(
                course.author,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontFamily: "Ubuntu",
                  fontSize: 13,
                  color: Colors.black45,
                ),
              ),
            ),
            const SizedBox(height: 2),
            Text(
              fmtDa(course.price),
              style: TextStyle(
                fontFamily: "Ubuntu",
                fontSize: 14,
                fontWeight: FontWeight.bold,
                color: greenN,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLatestCourseCard(Course course, BuildContext context) {
    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => CourseInfo(course: course),
          ),
        );
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
        child: Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(15),
            boxShadow: [
              BoxShadow(
                color: Colors.grey.withOpacity(0.2),
                spreadRadius: 2,
                blurRadius: 8,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      course.title,
                      textAlign: TextAlign.start,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: "Beiruti",
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                        color: Colors.black87,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      course.author,
                      textAlign: TextAlign.start,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: "Ubuntu",
                        fontSize: 13,
                        color: Colors.black45,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        _Pill(fmtDa(course.price), color: greenN, bold: true, font: "Ubuntu"),
                        if (course.category.isNotEmpty) _Pill(course.category, color: maincolor),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(12.0),
                child: Container(
                  width: 100,
                  height: 100,
                  decoration: BoxDecoration(
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.2),
                        spreadRadius: 2,
                        blurRadius: 8,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: CachedNetworkImage(
                    imageUrl: course.urlPicture,
                    fit: BoxFit.cover,
                    placeholder: (context, url) => Container(
                      width: 120,
                      height: 120,
                      color: Colors.grey[200],
                      child: const Center(child: CircularProgressIndicator()),
                    ),
                    errorWidget: (context, url, error) => Container(
                      width: 120,
                      height: 120,
                      color: Colors.grey[200],
                      child: Icon(Icons.broken_image, size: 48, color: Colors.grey),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPopularCoursesShimmer() {
    return ListView.builder(
      scrollDirection: Axis.horizontal,
      itemCount: 4,
      itemBuilder: (context, index) {
        return Shimmer.fromColors(
          baseColor: Colors.grey[300]!,
          highlightColor: Colors.grey[100]!,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 150,
                  height: 270,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                const SizedBox(height: 10),
                Container(
                  width: 150,
                  height: 20,
                  color: Colors.white,
                ),
                const SizedBox(height: 5),
                Container(
                  width: 100,
                  height: 16,
                  color: Colors.white,
                ),
                const SizedBox(height: 5),
                Container(
                  width: 60,
                  height: 16,
                  color: Colors.white,
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildLatestCoursesShimmer() {
    return ListView.builder(
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemCount: 5,
      itemBuilder: (context, index) {
        return Shimmer.fromColors(
          baseColor: Colors.grey[300]!,
          highlightColor: Colors.grey[100]!,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 8),
            child: Card(
              elevation: 4,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.start,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 140,
                        height: 20,
                        color: Colors.white,
                      ),
                      const SizedBox(height: 5),
                      Container(
                        width: 100,
                        height: 16,
                        color: Colors.white,
                      ),
                      const SizedBox(height: 5),
                      Container(
                        width: 80,
                        height: 24,
                        color: Colors.white,
                      ),
                    ],
                  ),
                  const SizedBox(width: 10),
                  Container(
                    width: 120,
                    height: 90,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class Header extends StatelessWidget {
  const Header({
    super.key,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      color: maincolor,
      child: Stack(
        children: [
          Positioned(
            bottom: 0,
            left: 0,
            right: 0,
            child: Container(
              height: 30,
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.only(
                  topLeft: Radius.circular(30),
                  topRight: Radius.circular(30),
                ),
              ),
            ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.only(top: 12, left: 16, right: 16),
              child: Column(
              children: [
                const Text(
                  "مرحبا بك في عالم الدورات التعليمية",
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontFamily: 'Beiruti',
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                  ),
                ), 
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20.0,
                    vertical: 15,
                  ),
                  child: GestureDetector(
                    onTap: () {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (context) => const CourseSearchScreen(),
                        ),
                      );
                    },
                    child: Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(15),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.1),
                            blurRadius: 10,
                            offset: const Offset(0, 5),
                          ),
                        ],
                      ),
                      child: const TextField(
                        enabled: false,
                        textAlign: TextAlign.start,
                        decoration: InputDecoration(
                          border: InputBorder.none,
                          hintText: 'ابحث عن دورة تعليمية…',
                          hintStyle: TextStyle(
                            color: Colors.grey,
                            fontFamily: 'Beiruti',
                            fontSize: 16,
                          ),
                          prefixIcon: Icon(Icons.search, color: Colors.grey),
                          contentPadding: EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 15,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 40),
              ],
            ),
            ),
          ),
        ],
      ),
    );
  }
}


/// Small tinted label used on the course cards (price, category).
class _Pill extends StatelessWidget {
  final String text;
  final Color color;
  final bool bold;
  final String font;
  const _Pill(this.text, {required this.color, this.bold = false, this.font = "Beiruti"});

  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(maxWidth: 160),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: color.withOpacity(0.1), borderRadius: BorderRadius.circular(20)),
        child: Text(
          text,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(fontFamily: font, fontSize: 13, fontWeight: bold ? FontWeight.bold : FontWeight.w600, color: color),
        ),
      );
}
