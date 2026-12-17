import 'package:flutter/material.dart';

/// A product from `GET /v1/products`.
class Product {
  final String id;
  final String code;
  final String title;
  final int price;
  final String description;
  final String category;
  final List<String> images;

  /// Option values exactly as stored (hex like "ffff0000" or a name like "أسود").
  /// Sent back unchanged with the order.
  final List<String> colors;
  final List<String> sizes;
  final List<String> shoeSizes;
  final double rating;
  final int? stock;
  final DateTime? createdAt;

  const Product({
    required this.id,
    this.code = '',
    required this.title,
    required this.price,
    this.description = '',
    this.category = '',
    this.images = const [],
    this.colors = const [],
    this.sizes = const [],
    this.shoeSizes = const [],
    this.rating = 0,
    this.stock,
    this.createdAt,
  });

  String? get image => images.isEmpty ? null : images.first;
  bool get outOfStock => stock != null && stock! <= 0;

  /// The colours can be drawn as swatches only when every value is a colour code.
  bool get colorsAreSwatches => colors.isNotEmpty && colors.every((c) => parseColor(c) != null);

  /// White-only "colour" lists come from products created without a colour.
  List<String> get realColors => colors.length == 1 && parseColor(colors.first)?.toARGB32() == 0xffffffff ? const [] : colors;

  factory Product.fromJson(Map<String, dynamic> j) => Product(
        id: '${j['id'] ?? ''}',
        code: '${j['code'] ?? ''}',
        title: '${j['title'] ?? ''}',
        price: j['price'] is num ? (j['price'] as num).toInt() : 0,
        description: '${j['description'] ?? ''}',
        category: '${j['category'] ?? ''}',
        images: _strings(j['images']).where((u) => u.startsWith('http')).toList(),
        colors: _strings(j['colors']),
        sizes: _strings(j['sizes']),
        shoeSizes: _strings(j['shoeSizes']),
        rating: j['rating'] is num ? (j['rating'] as num).toDouble() : 0,
        stock: j['stock'] is num ? (j['stock'] as num).toInt() : null,
        createdAt: DateTime.tryParse('${j['createdAt']}'),
      );
}

List<String> _strings(dynamic v) =>
    v is List ? v.map((e) => '$e'.trim()).where((e) => e.isNotEmpty).toList() : const [];

/// Accepts "ffff0000" (ARGB), "ff0000", "#ff0000" or "0xffff0000"; null if it is a name.
Color? parseColor(dynamic raw) {
  final m = RegExp(r'^(?:#|0x)?([0-9a-fA-F]{2})?([0-9a-fA-F]{6})$').firstMatch('$raw'.trim());
  if (m == null) return null;
  return Color(int.parse('${m.group(1) ?? 'ff'}${m.group(2)}', radix: 16));
}
