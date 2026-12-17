import 'dart:math' as math;

import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/home/model/product.dart';
import 'package:business_titans/Features/product/view/cart_dialog.dart';
import 'package:business_titans/Features/product/view/static_carousel.dart';
import 'package:business_titans/common/checkout_sheet.dart';
import 'package:business_titans/common/legacy_ui/home_widgets.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/cart_provider.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/services/orders.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

class ProductDetailsPage extends StatefulWidget {
  final Product product;
  const ProductDetailsPage({super.key, required this.product});

  @override
  State<ProductDetailsPage> createState() => _ProductDetailsPageState();
}

class _ProductDetailsPageState extends State<ProductDetailsPage> {
  String? _color;
  String? _size;
  String? _pointure;
  int _qty = 1;

  Product get p => widget.product;
  List<String> get _sizes => p.sizes;
  List<String> get _pointures => p.shoeSizes;
  List<String> get _colors => p.realColors;

  @override
  void initState() {
    super.initState();
    if (p.colors.length == 1) _color = p.colors.first; // also the hidden "no colour" value
    if (_sizes.length == 1) _size = _sizes.first;
    if (_pointures.length == 1) _pointure = _pointures.first;
  }

  /// Name of the first option still to choose, or null when all are chosen.
  String? get _missing {
    if (_colors.isNotEmpty && _color == null) return 'اختر اللون';
    if (_sizes.isNotEmpty && _size == null) return 'اختر المقاس';
    if (_pointures.isNotEmpty && _pointure == null) return 'اختر مقاس الحذاء';
    return null;
  }

  CartItem get _item => CartItem(product: p, selectedColor: _color, selectedSize: _size, selectedPointure: _pointure, quantity: _qty);

  bool _checkOptions() {
    final m = _missing;
    if (m != null) showMessage(context, m, error: true);
    return m == null;
  }

  void _addToCart() {
    if (!_checkOptions()) return;
    final cart = context.read<CartProvider>();
    final already = cart.isProductInCart(p, _color, size: _size, pointure: _pointure);
    cart.addToCart(product: p, selectedColor: _color, selectedSize: _size, selectedPointure: _pointure, quantity: _qty);
    showMessage(context, already ? 'تم تحديث الكمية في السلة' : 'تمت الإضافة إلى السلة بنجاح');
  }

  Future<void> _buyNow() async {
    if (!_checkOptions()) return;
    if (!context.read<ClientProvider>().isSignedIn) {
      showMessage(context, 'سجّل الدخول لإتمام الطلب', error: true);
      return;
    }
    final sent = await showCheckoutSheet(context, title: 'إتمام الطلب', items: [OrderItem.fromCart(_item)]);
    if (sent && mounted) await showOrderSentDialog(context, what: 'طلبك');
  }

  @override
  Widget build(BuildContext context) {
    final client = context.watch<ClientProvider>().client;
    final cart = context.watch<CartProvider>();
    final fee = Fees.productFee(client);
    final size = MediaQuery.sizeOf(context);
    final ts = textScaleOf(context);
    final headerH = math.min(size.width * 0.95, size.height * 0.5).clamp(260.0, 460.0);
    final side = storeSidePadding(size.width, min: 16);
    final inCart = cart.isProductInCart(p, _color, size: _size, pointure: _pointure);

    return Scaffold(
      backgroundColor: white,
      body: CustomScrollView(slivers: [
        SliverToBoxAdapter(
          child: SizedBox(
            height: headerH,
            child: Stack(fit: StackFit.expand, children: [
              ProductImageCarousel(images: p.images, bottomInset: 64 * ts + 24),
              const _Fade(top: true),
              const _Fade(top: false),
              // Toolbar
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: SafeArea(
                  bottom: false,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    child: Row(children: [
                      _DarkRound(
                        child: IconButton(
                          tooltip: 'رجوع',
                          icon: const Icon(Icons.arrow_back_ios_new_rounded, color: Colors.white, size: 20),
                          onPressed: () => Navigator.pop(context),
                        ),
                      ),
                      const Spacer(),
                      _DarkRound(
                        child: ValueListenableBuilder<Set<String>>(
                          valueListenable: favoriteProducts,
                          builder: (_, favs, __) {
                            final on = favs.contains(p.id);
                            return IconButton(
                              tooltip: on ? 'إزالة من المفضلة' : 'أضف إلى المفضلة',
                              icon: Icon(on ? Icons.favorite : Icons.favorite_border, size: 24, color: on ? Colors.red : Colors.white),
                              onPressed: () => toggleFavorite(p.id),
                            );
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      _DarkRound(
                        child: IconButton(
                          tooltip: 'السلة',
                          onPressed: () => showCartSheet(context),
                          icon: Badge(
                            isLabelVisible: cart.totalQuantity > 0,
                            label: Text('${cart.totalQuantity}', style: const TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold)),
                            backgroundColor: Colors.red,
                            child: const Icon(Icons.shopping_bag_outlined, color: Colors.white, size: 24),
                          ),
                        ),
                      ),
                    ]),
                  ),
                ),
              ),
              // Title over the photo
              Positioned(
                bottom: 0,
                left: 0,
                right: 0,
                child: IgnorePointer(
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(side + 4, 0, side + 4, 18),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(
                        p.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, fontFamily: 'Beiruti', color: Colors.white, height: 1.25),
                      ),
                      const SizedBox(height: 6),
                      Wrap(spacing: 16, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
                        if (p.rating > 0)
                          Row(mainAxisSize: MainAxisSize.min, children: [
                            Icon(Icons.star_rounded, color: orange, size: 20),
                            const SizedBox(width: 4),
                            Text(p.rating.toStringAsFixed(1),
                                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.white)),
                          ]),
                        Text(fmtDa(p.price), style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: greenN, fontFamily: 'Beiruti')),
                      ]),
                    ]),
                  ),
                ),
              ),
            ]),
          ),
        ),
        SliverPadding(
          padding: EdgeInsets.fromLTRB(side, 16, side, 20 + MediaQuery.paddingOf(context).bottom),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              // Price card
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: greenN.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: greenN.withValues(alpha: 0.3)),
                ),
                child: Row(children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text('سعر المنتج', style: TextStyle(fontSize: 14, fontFamily: 'Beiruti', color: Colors.grey)),
                      const SizedBox(height: 4),
                      Text(fmtDa(p.price + fee),
                          style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, fontFamily: 'Beiruti', color: greenN)),
                    ]),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(color: greenN, borderRadius: BorderRadius.circular(20)),
                    child: Text(fee > 0 ? 'اشتراك + منتج' : 'BT',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, fontFamily: 'Beiruti', color: Colors.white)),
                  ),
                ]),
              ),
              if (p.description.trim().isNotEmpty) ...[
                const SizedBox(height: 16),
                _SectionCard(
                  icon: Icons.description,
                  color: maincolor,
                  title: 'تفاصيل المنتج',
                  child: Text(p.description,
                      style: const TextStyle(fontSize: 16, fontFamily: 'Beiruti', height: 1.5, color: Colors.grey)),
                ),
              ],
              if (_colors.isNotEmpty) ...[
                const SizedBox(height: 16),
                _SectionCard(
                  icon: Icons.palette,
                  color: orange,
                  title: 'الألوان المتوفرة',
                  child: Wrap(spacing: 12, runSpacing: 12, children: [
                    for (final c in _colors)
                      if (p.colorsAreSwatches)
                        _ColorDot(color: parseColor(c)!, selected: _color == c, onTap: () => setState(() => _color = c))
                      else
                        _OptionPill(label: c, selected: _color == c, onTap: () => setState(() => _color = c)),
                  ]),
                ),
              ],
              if (_sizes.isNotEmpty) ...[
                const SizedBox(height: 16),
                _SectionCard(
                  icon: Icons.straighten,
                  color: violet1,
                  title: 'الأحجام المتوفرة',
                  child: Wrap(spacing: 12, runSpacing: 12, children: [
                    for (final s in _sizes) _OptionPill(label: s, selected: _size == s, onTap: () => setState(() => _size = s)),
                  ]),
                ),
              ],
              if (_pointures.isNotEmpty) ...[
                const SizedBox(height: 16),
                _SectionCard(
                  icon: Icons.ice_skating_outlined,
                  color: violet1,
                  title: 'مقاسات الحذاء',
                  child: Wrap(spacing: 12, runSpacing: 12, children: [
                    for (final s in _pointures) _OptionPill(label: s, selected: _pointure == s, onTap: () => setState(() => _pointure = s)),
                  ]),
                ),
              ],
              const SizedBox(height: 16),
              _SectionCard(
                icon: Icons.shopping_cart,
                color: greenN,
                title: 'الكمية',
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: _QuantitySelector(value: _qty, onChanged: (v) => setState(() => _qty = v)),
                ),
              ),
              const SizedBox(height: 16),
              // Total
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: violet1.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: violet1.withValues(alpha: 0.3)),
                ),
                child: Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 12,
                  runSpacing: 4,
                  children: [
                    const Text('السعر الإجمالي:',
                        style: TextStyle(fontFamily: 'Beiruti', fontSize: 18, fontWeight: FontWeight.bold, color: Colors.black)),
                    Text(fmtDa(p.price * _qty + fee),
                        style: TextStyle(fontFamily: 'Beiruti', fontSize: 20, fontWeight: FontWeight.bold, color: greenN)),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              // Info tiles
              Container(
                decoration: _cardDecoration,
                clipBehavior: Clip.antiAlias,
                child: Column(children: [
                  _InfoTile(
                    icon: Icons.card_membership,
                    color: orange,
                    title: 'حقوق الاشتراك',
                    children: [
                      _InfoBox(
                        icon: Icons.info_outline,
                        color: orange,
                        title: 'يتم دفع اشتراك المنتجات مرة واحدة كل 12 شهر',
                        subtitle: 'سعر الاشتراك: ${fmtDa(Fees.product)}',
                        subtitleColor: orange,
                      ),
                      if (fee == 0)
                        Padding(
                          padding: const EdgeInsets.only(top: 10),
                          child: _InfoBox(icon: Icons.verified_outlined, color: greenN, title: 'اشتراكك في المنتجات فعّال'),
                        ),
                    ],
                  ),
                  const Divider(height: 1),
                  _InfoTile(
                    icon: Icons.payment,
                    color: greenN,
                    title: 'طريقة الدفع',
                    children: [
                      _InfoBox(icon: Icons.credit_card, color: greenN, title: 'بريدي موب'),
                      const SizedBox(height: 10),
                      _InfoBox(icon: Icons.account_balance, color: greenN, title: 'بالحساب الجاري CCP'),
                    ],
                  ),
                  const Divider(height: 1),
                  _InfoTile(
                    icon: Icons.local_shipping,
                    color: maincolor,
                    title: 'طريقة التوصيل',
                    children: [
                      _InfoBox(
                        icon: Icons.local_shipping,
                        color: maincolor,
                        title: 'توصيل عادي',
                        subtitle: '24 ساعة - 48 ساعة في أيام العمل',
                      ),
                    ],
                  ),
                ]),
              ),
              const SizedBox(height: 24),
              _BigButton(
                label: 'الشراء الآن',
                icon: Icons.shopping_bag_outlined,
                background: violet1,
                foreground: Colors.white,
                onPressed: _buyNow,
              ),
              const SizedBox(height: 12),
              _BigButton(
                label: inCart ? 'تحديث السلة' : 'الإضافة إلى السلة',
                icon: Icons.shopping_cart,
                background: inCart ? Colors.orange : backgrey,
                foreground: inCart ? Colors.white : violet1,
                elevation: 2,
                onPressed: _addToCart,
              ),
            ]),
          ),
        ),
      ]),
    );
  }
}

String categoryLabel(String key) => const {
      'manswear': 'ملابس رجالية',
      'womenswear': 'ملابس نسائية',
      'accessories': 'إكسسوارات',
      'furniture': 'أثاث',
      'electromenager': 'أجهزة كهرومنزلية',
      'electronics': 'إلكترونيات',
      'sports': 'رياضة',
      'books': 'مواد تجميل',
    }[key] ??
    key;

final _cardDecoration = BoxDecoration(
  color: Colors.white,
  borderRadius: BorderRadius.circular(16),
  boxShadow: [BoxShadow(color: Colors.grey.withValues(alpha: 0.12), spreadRadius: 1, blurRadius: 10, offset: const Offset(0, 2))],
);

class _Fade extends StatelessWidget {
  final bool top;
  const _Fade({required this.top});
  @override
  Widget build(BuildContext context) => Positioned(
        top: top ? 0 : null,
        bottom: top ? null : 0,
        left: 0,
        right: 0,
        height: top ? 110 : 150,
        child: IgnorePointer(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: top
                    ? [Colors.black.withValues(alpha: 0.6), Colors.transparent]
                    : [Colors.transparent, Colors.black.withValues(alpha: 0.8)],
              ),
            ),
          ),
        ),
      );
}

class _DarkRound extends StatelessWidget {
  final Widget child;
  const _DarkRound({required this.child});
  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.5), borderRadius: BorderRadius.circular(25)),
        child: child,
      );
}

class _SectionCard extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final Widget child;
  const _SectionCard({required this.icon, required this.color, required this.title, required this.child});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(18),
        decoration: _cardDecoration,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
              child: Icon(icon, color: color, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, fontFamily: 'Beiruti')),
            ),
          ]),
          const SizedBox(height: 16),
          child,
        ]),
      );
}

class _ColorDot extends StatelessWidget {
  final Color color;
  final bool selected;
  final VoidCallback onTap;
  const _ColorDot({required this.color, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final light = color.computeLuminance() > 0.6;
    return Semantics(
      button: true,
      selected: selected,
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: 50,
          height: 50,
          decoration: BoxDecoration(
            color: color,
            shape: BoxShape.circle,
            border: Border.all(
              color: selected ? Colors.black.withValues(alpha: 0.8) : (light ? Colors.grey.withValues(alpha: 0.4) : Colors.transparent),
              width: 2,
            ),
            boxShadow: selected
                ? [BoxShadow(color: Colors.black.withValues(alpha: 0.2), spreadRadius: 2, blurRadius: 8, offset: const Offset(0, 2))]
                : null,
          ),
          child: selected ? Icon(Icons.check, color: light ? Colors.black : Colors.white, size: 24) : null,
        ),
      ),
    );
  }
}

/// Round option (size, shoe size, named colour); widens for long values.
class _OptionPill extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _OptionPill({required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        child: GestureDetector(
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            constraints: const BoxConstraints(minWidth: 50, minHeight: 50),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(25),
              border: Border.all(color: selected ? violet1 : Colors.grey.withValues(alpha: 0.3), width: 2),
              boxShadow: selected
                  ? [BoxShadow(color: violet1.withValues(alpha: 0.3), spreadRadius: 1, blurRadius: 8, offset: const Offset(0, 2))]
                  : null,
            ),
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: TextStyle(color: selected ? violet1 : Colors.black, fontWeight: FontWeight.bold, fontSize: 16, fontFamily: 'Beiruti'),
            ),
          ),
        ),
      );
}

class _QuantitySelector extends StatelessWidget {
  final int value;
  final ValueChanged<int> onChanged;
  const _QuantitySelector({required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          border: Border.all(color: Colors.grey.withValues(alpha: 0.3)),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          IconButton(
            tooltip: 'إنقاص',
            icon: Icon(Icons.remove, color: value > 1 ? greenN : Colors.grey),
            onPressed: value > 1 ? () => onChanged(value - 1) : null,
            padding: const EdgeInsets.all(12),
          ),
          SizedBox(
            width: 64,
            child: Text('$value',
                textAlign: TextAlign.center, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, fontFamily: 'Beiruti')),
          ),
          IconButton(
            tooltip: 'زيادة',
            icon: Icon(Icons.add, color: value < CartProvider.maxQuantity ? greenN : Colors.grey),
            onPressed: value < CartProvider.maxQuantity ? () => onChanged(value + 1) : null,
            padding: const EdgeInsets.all(12),
          ),
        ]),
      );
}

class _InfoTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final List<Widget> children;
  const _InfoTile({required this.icon, required this.color, required this.title, required this.children});

  @override
  Widget build(BuildContext context) => ExpansionTile(
        shape: const Border(),
        collapsedShape: const Border(),
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
          child: Icon(icon, color: color, size: 20),
        ),
        title: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, fontFamily: 'Beiruti')),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        children: children,
      );
}

class _InfoBox extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final String? subtitle;
  final Color? subtitleColor;
  const _InfoBox({required this.icon, required this.color, required this.title, this.subtitle, this.subtitleColor});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.05),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withValues(alpha: 0.2)),
        ),
        child: Row(children: [
          Icon(icon, color: color, size: 24),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontFamily: 'Beiruti', fontSize: 15, fontWeight: FontWeight.w500)),
              if (subtitle != null) ...[
                const SizedBox(height: 4),
                Text(subtitle!,
                    style: TextStyle(
                      fontFamily: 'Beiruti',
                      fontSize: 14,
                      color: subtitleColor ?? Colors.grey,
                      fontWeight: subtitleColor != null ? FontWeight.bold : FontWeight.normal,
                    )),
              ],
            ]),
          ),
        ]),
      );
}

class _BigButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final Color background;
  final Color foreground;
  final double elevation;
  final VoidCallback onPressed;
  const _BigButton({
    required this.label,
    required this.icon,
    required this.background,
    required this.foreground,
    required this.onPressed,
    this.elevation = 4,
  });

  @override
  Widget build(BuildContext context) => ElevatedButton(
        style: ElevatedButton.styleFrom(
          backgroundColor: background,
          foregroundColor: foreground,
          minimumSize: const Size(double.infinity, 56),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          elevation: elevation,
          shadowColor: background.withValues(alpha: 0.3),
        ),
        onPressed: onPressed,
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(icon, color: foreground, size: 24),
          const SizedBox(width: 12),
          Flexible(
            child: Text(label,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: foreground, fontFamily: 'Beiruti')),
          ),
        ]),
      );
}
