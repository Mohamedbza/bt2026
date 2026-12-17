import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

/// First image of a product (the URL comes with the product from the API).
///
/// Pass `height: double.infinity` to fill the parent (e.g. inside Expanded).
class ProductImagePreview extends StatelessWidget {
  final String? url;
  final double height;
  const ProductImagePreview({super.key, required this.url, required this.height});

  @override
  Widget build(BuildContext context) {
    final h = height.isFinite ? height : null;
    final placeholder = Container(
      height: h,
      width: double.infinity,
      decoration: BoxDecoration(color: Colors.grey[200], borderRadius: BorderRadius.circular(8)),
    );

    if (url == null || url!.isEmpty) {
      return Container(
        height: h,
        width: double.infinity,
        color: Colors.grey[200],
        alignment: Alignment.center,
        padding: const EdgeInsets.all(8),
        child: const FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            'لا توجد صورة',
            style: TextStyle(color: Colors.black54, fontSize: 16, fontWeight: FontWeight.bold, fontFamily: 'Beiruti'),
          ),
        ),
      );
    }

    return CachedNetworkImage(
      imageUrl: url!,
      fit: BoxFit.cover,
      height: h,
      width: double.infinity,
      memCacheWidth: 600,
      placeholder: (_, __) => placeholder,
      errorWidget: (_, __, ___) => Container(
        height: h,
        width: double.infinity,
        color: Colors.grey[200],
        child: const Center(child: Icon(Icons.broken_image, color: Colors.grey)),
      ),
    );
  }
}
