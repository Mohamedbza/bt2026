import 'package:business_titans/Colors/colors.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

import 'full_screen_image_viewer.dart';

/// Swipeable product photos; tap opens the full-screen viewer. Fills its parent.
class ProductImageCarousel extends StatefulWidget {
  final List<String> images;

  /// Space kept free at the bottom (e.g. for a title drawn over the photos),
  /// so the page dots stay visible above it.
  final double bottomInset;

  const ProductImageCarousel({super.key, required this.images, this.bottomInset = 0});

  @override
  State<ProductImageCarousel> createState() => _ProductImageCarouselState();
}

class _ProductImageCarouselState extends State<ProductImageCarousel> {
  final PageController _pageController = PageController();
  List<String> get _imageUrls => widget.images;
  int _currentPage = 0;

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _openViewer() => Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => FullScreenImageViewer(imageUrls: _imageUrls, initialIndex: _currentPage)),
      );

  @override
  Widget build(BuildContext context) {
    if (_imageUrls.isEmpty) {
      return ColoredBox(
        color: Colors.grey[300]!,
        child: const Center(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.image_not_supported_outlined, size: 44, color: Colors.grey),
            SizedBox(height: 8),
            Text('لا توجد صور لهذا المنتج', style: TextStyle(fontFamily: 'Beiruti', color: Colors.black54)),
          ]),
        ),
      );
    }

    return Stack(fit: StackFit.expand, children: [
      GestureDetector(
        onTap: _openViewer,
        child: PageView.builder(
          controller: _pageController,
          itemCount: _imageUrls.length,
          onPageChanged: (index) => setState(() => _currentPage = index),
          itemBuilder: (context, index) => CachedNetworkImage(
            imageUrl: _imageUrls[index],
            fit: BoxFit.cover,
            placeholder: (_, __) => Container(color: Colors.grey[300], child: const Center(child: CircularProgressIndicator())),
            errorWidget: (_, __, ___) => Container(
              color: Colors.grey[300],
              child: const Center(child: Icon(Icons.broken_image, size: 50)),
            ),
          ),
        ),
      ),
      if (_imageUrls.length > 1)
        PositionedDirectional(
          bottom: widget.bottomInset + 12,
          end: 16,
          child: IgnorePointer(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.black.withValues(alpha: 0.55),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: Colors.white.withValues(alpha: 0.3)),
              ),
              child: Text(
                '${_currentPage + 1}/${_imageUrls.length}',
                style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold, fontFamily: 'Beiruti'),
              ),
            ),
          ),
        ),
      if (_imageUrls.length > 1)
        Positioned(
          bottom: widget.bottomInset + 16,
          left: 70,
          right: 70,
          child: Wrap(
            alignment: WrapAlignment.center,
            children: List.generate(_imageUrls.length, (index) {
              return GestureDetector(
                onTap: () => _pageController.animateToPage(index, duration: const Duration(milliseconds: 300), curve: Curves.easeInOut),
                child: Container(
                  width: 8,
                  height: 8,
                  margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: _currentPage == index ? white : Colors.grey[400],
                  ),
                ),
              );
            }),
          ),
        ),
    ]);
  }
}
