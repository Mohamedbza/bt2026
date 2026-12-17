import 'dart:async';
import 'package:business_titans/Colors/colors.dart';
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';

class Carousel extends StatefulWidget {
  const Carousel({super.key});

  @override
  State<Carousel> createState() => _CarouselState();
}

class _CarouselState extends State<Carousel> {
  int _currentPage = 0;
  Timer? _timer;
  final List<String> _imagePaths = [
    'https://businesstitans.pro/slidershow/11.png',
    'https://businesstitans.pro/slidershow/22.png',
    'https://businesstitans.pro/slidershow/33.png',
  ];

  @override
  void initState() {
    super.initState();
    startAutoSlide();
  }

  void startAutoSlide() {
    _timer = Timer.periodic(const Duration(seconds: 3), (Timer timer) {
      if (!mounted) return;
      setState(() {
        _currentPage = (_currentPage + 1) % _imagePaths.length;
      });
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        // Fade Transition Image with fixed size
        Center(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(5),
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 500),
              transitionBuilder: (Widget child, Animation<double> animation) {
                return FadeTransition(opacity: animation, child: child);
              },
              child: CachedNetworkImage(
                imageUrl: _imagePaths[_currentPage],
                key: ValueKey<int>(_currentPage),
                fit: BoxFit.cover,
                height: 200,
                width: double.infinity,
                placeholder: (context, url) => Container(
                  height: 200,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: [
                        Colors.grey[300]!,
                        Colors.grey[100]!,
                        Colors.grey[300]!,
                      ],
                    ),
                  ),
                  child: ShaderMask(
                    shaderCallback: (bounds) {
                      return LinearGradient(
                        begin: Alignment.centerLeft,
                        end: Alignment.centerRight,
                        colors: [Colors.transparent, Colors.white, Colors.transparent],
                        stops: const [0.0, 0.5, 1.0],
                        tileMode: TileMode.clamp,
                      ).createShader(bounds);
                    },
                    blendMode: BlendMode.srcIn,
                    child: Container(
                      color: Colors.white,
                    ),
                  ),
                ),
                errorWidget: (context, url, error) => Container(
                  height: 200,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    color: Colors.grey[300],
                    borderRadius: BorderRadius.circular(5),
                  ),
                  child: const Icon(
                    Icons.error_outline,
                    color: Colors.grey,
                    size: 50,
                  ),
                ),
                fadeInDuration: const Duration(milliseconds: 300),
                fadeOutDuration: const Duration(milliseconds: 300),
              ),
            ),
          ),
        ),
        // Dots Indicator
        Positioned(
          left: 0,
          right: 0,
          bottom: 6,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(_imagePaths.length, (index) {
              return GestureDetector(
                onTap: () {
                  setState(() {
                    _currentPage = index;
                  });
                },
                child: Container(
                  margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    shape: BoxShape.rectangle,
                    color: _currentPage == index
                        ? maincolor
                        : white,
                  ),
                ),
              );
            }),
          ),
        ),
      ],
    );
  }
}