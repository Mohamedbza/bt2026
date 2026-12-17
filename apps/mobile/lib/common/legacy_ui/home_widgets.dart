import 'dart:math' as math;

import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/home/model/product.dart';
import 'package:business_titans/Features/home/view/product_image_preview.dart';
import 'package:business_titans/Features/product/view/products_details.dart';
import 'package:business_titans/common/ui.dart';
import 'package:flutter/material.dart';

/// Shared pieces of the original (pre-redesign) store look: the shadowed
/// product tiles, the gradient "اشتري الان" strip and the layout maths that
/// keeps them from overflowing on small phones, large text and tablets.
///
/// Colours come from `Colors/colors.dart` (maincolor, violet1, greenN...), so
/// the palette is switched in one place.

/// Widest the store content gets; wider screens centre it.
const double kStoreMaxWidth = 760;

/// Horizontal padding that centres content at [kStoreMaxWidth] on tablets.
double storeSidePadding(double screenWidth, {double min = 16}) =>
    math.max(min, (screenWidth - kStoreMaxWidth) / 2);

/// Text scale factor (1.0 = default size).
double textScaleOf(BuildContext context) => MediaQuery.textScalerOf(context).scale(1);

/// Columns for a product grid of [width]: 2 on phones, more on tablets.
int storeGridColumns(double width) => width >= 900
    ? 4
    : width >= 600
        ? 3
        : 2;

/// Grid delegate for product tiles: the column count follows the width and the
/// tile height grows with the text size, so the text never overflows.
SliverGridDelegate storeGridDelegate(
  BuildContext context, {
  required double width,
  double spacing = 12,
  double runSpacing = 14,
  double imageRatio = 0.78,
  double textBlock = 112,
}) {
  final cols = storeGridColumns(width);
  final tile = (width - spacing * (cols - 1)) / cols;
  return SliverGridDelegateWithFixedCrossAxisCount(
    crossAxisCount: cols,
    crossAxisSpacing: spacing,
    mainAxisSpacing: runSpacing,
    mainAxisExtent: tile * imageRatio + textBlock * textScaleOf(context),
  );
}

/// Purple gradient of the original buttons and strips.
LinearGradient get legacyGradient => LinearGradient(
      colors: [maincolor, violet1],
      begin: AlignmentDirectional.centerEnd,
      end: AlignmentDirectional.centerStart,
    );

/// Session favourites (the hearts on the tiles); local only, as before.
final ValueNotifier<Set<String>> favoriteProducts = ValueNotifier(<String>{});

void toggleFavorite(String id) {
  final next = Set<String>.of(favoriteProducts.value);
  if (!next.remove(id)) next.add(id);
  favoriteProducts.value = next;
}

void openProduct(BuildContext context, Product product) =>
    Navigator.push(context, MaterialPageRoute(builder: (_) => ProductDetailsPage(product: product)));

/// Heart button that follows [favoriteProducts].
class FavoriteHeart extends StatelessWidget {
  final String productId;
  final double size;
  final Color idleColor;
  const FavoriteHeart({super.key, required this.productId, this.size = 25, this.idleColor = Colors.white});

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<Set<String>>(
        valueListenable: favoriteProducts,
        builder: (_, favs, __) {
          final on = favs.contains(productId);
          return IconButton(
            tooltip: on ? 'إزالة من المفضلة' : 'أضف إلى المفضلة',
            onPressed: () => toggleFavorite(productId),
            icon: Icon(on ? Icons.favorite : Icons.favorite_border,
                color: on ? Colors.red : idleColor,
                size: size,
                shadows: const [Shadow(color: Colors.black38, blurRadius: 6)]),
          );
        },
      );
}

/// The gradient "اشتري الان" strip under a product card.
class BuyNowStrip extends StatelessWidget {
  final VoidCallback onTap;
  final double radius;
  final String label;
  const BuyNowStrip({super.key, required this.onTap, this.radius = 10, this.label = 'اشتري الان'});

  @override
  Widget build(BuildContext context) {
    final r = BorderRadius.vertical(bottom: Radius.circular(radius));
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: legacyGradient,
        borderRadius: r,
        boxShadow: [BoxShadow(color: violet1.withValues(alpha: 0.3), offset: const Offset(0, 4), blurRadius: 12, spreadRadius: 1)],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 10),
            child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              Container(
                padding: const EdgeInsets.all(5),
                decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(6)),
                child: const Icon(Icons.shopping_cart_outlined, color: Colors.white, size: 17),
              ),
              const SizedBox(width: 8),
              Flexible(
                child: Text(label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white, fontFamily: 'Beiruti', fontSize: 14, fontWeight: FontWeight.bold)),
              ),
              const SizedBox(width: 4),
              const Icon(Icons.arrow_forward_ios, color: Colors.white, size: 13),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Grid tile of the original home ("اخر الاضافات") and search results:
/// white rounded card, image with a dark fade and a heart, title, category
/// badge, green price and a small cart icon.
class HomeGridTile extends StatelessWidget {
  final Product product;
  final VoidCallback? onTap;
  const HomeGridTile({super.key, required this.product, this.onTap});

  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap ?? () => openProduct(context, product),
        child: Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.08), offset: const Offset(0, 4), blurRadius: 12)],
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Expanded(
              child: Stack(fit: StackFit.expand, children: [
                ProductImagePreview(url: product.image, height: double.infinity),
                const Positioned(
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 40,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Colors.transparent, Color(0x4D000000)],
                      ),
                    ),
                  ),
                ),
                PositionedDirectional(top: 2, start: 2, child: FavoriteHeart(productId: product.id)),
                if (product.outOfStock) const PositionedDirectional(bottom: 8, start: 8, child: _Pill('نفد المخزون', Colors.red)),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 8, 8, 10),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                Text(product.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontFamily: 'Beiruti', fontSize: 13, fontWeight: FontWeight.bold, color: Colors.black87, height: 1.3)),
                const SizedBox(height: 3),
                if (product.category.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(color: maincolor.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
                    child: Text(categoryLabel(product.category),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontFamily: 'Beiruti', fontSize: 10, fontWeight: FontWeight.w600, color: maincolor)),
                  ),
                const SizedBox(height: 6),
                Row(children: [
                  Expanded(
                    child: Text(fmtDa(product.price),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold, fontSize: 14, color: greenN)),
                  ),
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(color: maincolor, borderRadius: BorderRadius.circular(6)),
                    child: const Icon(Icons.shopping_cart_outlined, color: Colors.white, size: 14),
                  ),
                ]),
              ]),
            ),
          ]),
        ),
      );
}

/// Grid tile of the original "جميع المنتجات" page: shadowed card with the
/// gradient "اشتري الان" strip at the bottom.
class ProductGridItem extends StatelessWidget {
  final Product product;
  const ProductGridItem({super.key, required this.product});

  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: () => openProduct(context, product),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(
            child: Container(
              decoration: BoxDecoration(
                color: white,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(10)),
                boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.15), blurRadius: 8)],
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Expanded(
                  child: Stack(fit: StackFit.expand, children: [
                    ProductImagePreview(url: product.image, height: double.infinity),
                    PositionedDirectional(top: 2, start: 2, child: FavoriteHeart(productId: product.id)),
                  ]),
                ),
                Padding(
                  padding: const EdgeInsets.all(8),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                    Text(product.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontFamily: 'Beiruti', fontSize: 15, fontWeight: FontWeight.bold, height: 1.3)),
                    if (product.category.isNotEmpty)
                      Text(categoryLabel(product.category),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontFamily: 'Beiruti', fontSize: 13, fontWeight: FontWeight.bold, color: Colors.grey)),
                    Text(fmtDa(product.price),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold, fontSize: 14, color: greenN)),
                  ]),
                ),
              ]),
            ),
          ),
          BuyNowStrip(onTap: () => openProduct(context, product)),
        ]),
      );
}

class _Pill extends StatelessWidget {
  final String text;
  final Color color;
  const _Pill(this.text, this.color);
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(10)),
        child: Text(text, style: const TextStyle(fontFamily: 'Beiruti', color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold)),
      );
}

/// Centered icon + title + text used for empty and error states.
class StoreMessage extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? text;
  final Widget? action;
  const StoreMessage({super.key, required this.icon, required this.title, this.text, this.action});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 72, color: Colors.grey[400]),
          const SizedBox(height: 14),
          Text(title,
              textAlign: TextAlign.center,
              style: TextStyle(fontFamily: 'Beiruti', fontSize: 20, fontWeight: FontWeight.bold, color: Colors.grey[700])),
          if (text != null) ...[
            const SizedBox(height: 6),
            Text(text!, textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Beiruti', fontSize: 14, color: Colors.grey[600])),
          ],
          if (action != null) ...[const SizedBox(height: 18), action!],
        ]),
      );
}

/// Rounded violet button of the original screens.
class LegacyButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final Color? color;
  final Color foreground;
  const LegacyButton({super.key, required this.label, this.onPressed, this.icon, this.color, this.foreground = Colors.white});

  @override
  Widget build(BuildContext context) => ElevatedButton(
        style: ElevatedButton.styleFrom(
          backgroundColor: color ?? violet1,
          foregroundColor: foreground,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        ),
        onPressed: onPressed,
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 20, color: foreground), const SizedBox(width: 8)],
          Flexible(
            child: Text(label,
                textAlign: TextAlign.center,
                style: TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold, fontSize: 15, color: foreground)),
          ),
        ]),
      );
}
