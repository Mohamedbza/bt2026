import 'dart:math' as math;

import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/home/model/product.dart';
import 'package:business_titans/Features/home/view/product_image_preview.dart';
import 'package:business_titans/Features/home/view/search_screen.dart';
import 'package:business_titans/Features/notifications.dart';
import 'package:business_titans/Features/product/view/all_products.dart';
import 'package:business_titans/Features/product/view/cart_dialog.dart';
import 'package:business_titans/Features/product/view/products_details.dart';
import 'package:business_titans/common/carousel.dart';
import 'package:business_titans/common/legacy_ui/home_widgets.dart';
import 'package:business_titans/common/navbarfreelancer.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/cart_provider.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/providers/notification_provider.dart';
import 'package:business_titans/providers/product_provider.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shimmer/shimmer.dart';

const _categoryIcons = <String, IconData>{
  'womenswear': Icons.shopping_bag_outlined,
  'manswear': Icons.checkroom,
  'accessories': Icons.watch,
  'books': Icons.book,
  'furniture': Icons.chair,
  'electromenager': Icons.local_laundry_service_outlined,
  'electronics': Icons.phone_android,
  'sports': Icons.sports_soccer,
};

class Home extends StatefulWidget {
  const Home({super.key});

  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  String? _category; // null = home feed ("الكل")

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    if (!mounted) return;
    final products = context.read<ProductProvider>();
    final notifications = context.read<NotificationProvider>();
    await Future.wait([products.loadHome(), notifications.fetchNotifications()]);
  }

  void _pickCategory(String? c) => setState(() => _category = c);

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ProductProvider>();
    final all = provider.allProducts;
    final feed = _category == null ? null : provider.category(_category!);
    final inCategory = feed?.items ?? const <Product>[];

    final screenW = MediaQuery.sizeOf(context).width;
    final side = storeSidePadding(screenW, min: 20);
    final contentW = screenW - side * 2;

    SliverPadding padded(Widget sliver, {double top = 0, double bottom = 0}) =>
        SliverPadding(padding: EdgeInsets.fromLTRB(side, top, side, bottom), sliver: sliver);

    // Purple behind the status bar; the list scrolls below it, not under the
    // clock and battery icons.
    return Scaffold(
      backgroundColor: white,
      bottomNavigationBar: customBottomNavigationBar(context, 3),
      body: ColoredBox(color: maincolor, child: SafeArea(bottom: false, child: ColoredBox(color: white, child: RefreshIndicator(
        onRefresh: _load,
        child: CustomScrollView(slivers: [
          SliverToBoxAdapter(child: _Header(side: side, selected: _category, onSelect: _pickCategory)),
          if (provider.isLoading && all.isEmpty)
            padded(SliverToBoxAdapter(child: _HomeShimmer(width: contentW)))
          else if (provider.error != null && all.isEmpty)
            SliverFillRemaining(
              hasScrollBody: false,
              child: Center(
                child: StoreMessage(
                  icon: Icons.cloud_off_rounded,
                  title: 'تعذر تحميل المنتجات',
                  text: provider.error!,
                  action: LegacyButton(label: 'إعادة المحاولة', onPressed: _load),
                ),
              ),
            )
          else if (_category != null) ...[
            padded(
              SliverToBoxAdapter(
                child: Row(children: [
                  Expanded(child: _Title(categoryLabel(_category!))),
                  if (feed!.total > 0)
                    Text('${feed.total} منتج', style: const TextStyle(fontFamily: 'Beiruti', color: Colors.grey, fontWeight: FontWeight.bold)),
                ]),
              ),
              bottom: 10,
            ),
            if (inCategory.isEmpty)
              SliverFillRemaining(
                hasScrollBody: false,
                child: Center(
                  child: feed.loading || feed.hasMore && feed.error == null
                      ? const CircularProgressIndicator()
                      : feed.error != null
                          ? StoreMessage(
                              icon: Icons.cloud_off_rounded,
                              title: 'تعذر تحميل المنتجات',
                              text: feed.error!,
                              action: LegacyButton(label: 'إعادة المحاولة', onPressed: feed.refresh),
                            )
                          : const StoreMessage(
                              icon: Icons.inventory_2_outlined,
                              title: 'لا توجد منتجات متاحة',
                              text: 'جرّب فئة أخرى.',
                            ),
                ),
              )
            else ...[
              padded(
                SliverGrid(
                  gridDelegate: storeGridDelegate(context, width: contentW),
                  delegate: SliverChildBuilderDelegate((_, i) => HomeGridTile(product: inCategory[i]), childCount: inCategory.length),
                ),
              ),
              if (feed.items.length < feed.total)
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.only(top: 18),
                    child: Center(
                      child: feed.loading
                          ? const CircularProgressIndicator()
                          : LegacyButton(label: 'عرض المزيد', onPressed: feed.loadMore),
                    ),
                  ),
                ),
            ],
          ] else ...[
            padded(const SliverToBoxAdapter(child: Carousel())),
            if (provider.first10Products.isNotEmpty) ...[
              padded(const SliverToBoxAdapter(child: _Title('المنتجات الرائجة')), top: 20),
              SliverToBoxAdapter(child: _TrendingRow(products: provider.first10Products, side: side, width: contentW)),
            ],
            padded(const SliverToBoxAdapter(child: _OfferBanner()), top: 20),
            padded(
              SliverToBoxAdapter(
                child: Row(children: [
                  const Expanded(child: _Title('اخر الاضافات')),
                  DecoratedBox(
                    decoration: BoxDecoration(color: violet1, borderRadius: BorderRadius.circular(10)),
                    child: TextButton(
                      onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ProductsGridView())),
                      child: Text('عرض جميع المنتجات',
                          style: TextStyle(fontSize: 12, fontFamily: 'Beiruti', color: white, fontWeight: FontWeight.bold)),
                    ),
                  ),
                ]),
              ),
              top: 32,
              bottom: 12,
            ),
            padded(
              SliverGrid(
                gridDelegate: storeGridDelegate(context, width: contentW),
                delegate: SliverChildBuilderDelegate(
                  (_, i) => HomeGridTile(product: (provider.latestProducts.isNotEmpty ? provider.latestProducts : all)[i]),
                  childCount: math.min(10, (provider.latestProducts.isNotEmpty ? provider.latestProducts : all).length),
                ),
              ),
            ),
          ],
          const SliverToBoxAdapter(child: SizedBox(height: 24)),
        ]),
      )))),
    );
  }
}

class _Title extends StatelessWidget {
  final String text;
  const _Title(this.text);
  @override
  Widget build(BuildContext context) => Text(
        text,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(fontSize: 20, fontFamily: 'Beiruti', fontWeight: FontWeight.bold),
      );
}

/// Purple header of the original home: decorative circles, greeting,
/// notification and cart icons, search box and the category buttons.
class _Header extends StatelessWidget {
  final double side;
  final String? selected;
  final ValueChanged<String?> onSelect;
  const _Header({required this.side, required this.selected, required this.onSelect});

  @override
  Widget build(BuildContext context) {
    final name = context.select<ClientProvider, String>((p) => p.client.username);
    final top = MediaQuery.paddingOf(context).top;

    return Container(
      color: maincolor,
      child: Stack(clipBehavior: Clip.hardEdge, children: [
        Positioned(right: -80, top: -40, child: _circle(200)),
        Positioned(right: -100, top: 120, child: _circle(180)),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          child: Container(
            height: 30,
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.only(top: top + 10, bottom: 40),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Padding(
              padding: EdgeInsetsDirectional.only(start: side, end: math.max(4, side - 12)),
              child: Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Text(
                      'يوم جميل للتسوق أليس كذلك ؟',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontFamily: 'Beiruti', fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white),
                    ),
                    if (name.isNotEmpty)
                      Text(
                        name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontFamily: 'Beiruti', color: Colors.white, fontSize: 21, fontWeight: FontWeight.bold),
                      ),
                  ]),
                ),
                const _CartButton(),
                const _NotificationsButton(),
              ]),
            ),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: side, vertical: 15),
              child: Material(
                color: Colors.white,
                borderRadius: BorderRadius.circular(15),
                elevation: 6,
                shadowColor: Colors.black26,
                child: InkWell(
                  borderRadius: BorderRadius.circular(15),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SearchScreen())),
                  child: const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 20, vertical: 15),
                    child: Row(children: [
                      Icon(Icons.search, color: Colors.grey),
                      SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'ابحث عن منتجات...',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(color: Colors.grey, fontFamily: 'Beiruti', fontSize: 16),
                        ),
                      ),
                    ]),
                  ),
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: side),
              child: const Text(
                'الفئات الشعبية',
                style: TextStyle(fontFamily: 'Beiruti', fontSize: 18, color: Colors.white, fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(height: 10),
            _Categories(side: side, selected: selected, onSelect: onSelect),
          ]),
        ),
      ]),
    );
  }

  static Widget _circle(double size) => IgnorePointer(
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white.withValues(alpha: 0.2)),
        ),
      );
}

class _NotificationsButton extends StatelessWidget {
  const _NotificationsButton();
  @override
  Widget build(BuildContext context) {
    final unread = context.watch<NotificationProvider>().unreadCount;
    return IconButton(
      tooltip: 'الاشعارات',
      onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsPage())),
      icon: Badge(
        isLabelVisible: unread > 0,
        label: Text(unread > 99 ? '99+' : '$unread', style: const TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold)),
        backgroundColor: Colors.red,
        child: Icon(Icons.notifications, color: white, size: 30),
      ),
    );
  }
}

class _CartButton extends StatelessWidget {
  const _CartButton();
  @override
  Widget build(BuildContext context) {
    final count = context.watch<CartProvider>().totalQuantity;
    return IconButton(
      tooltip: 'سلة الشراء',
      onPressed: () => showCartSheet(context),
      icon: Badge(
        isLabelVisible: count > 0,
        label: Text(count > 99 ? '99+' : '$count', style: const TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold)),
        backgroundColor: Colors.red,
        child: Icon(Icons.shopping_cart, color: white, size: 30),
      ),
    );
  }
}

class _Categories extends StatelessWidget {
  final double side;
  final String? selected;
  final ValueChanged<String?> onSelect;
  const _Categories({required this.side, required this.selected, required this.onSelect});

  /// Categories that have products (from the server), busiest first; the
  /// built-in list until it has loaded.
  List<String> _keys(BuildContext context) {
    final server = context.watch<ProductProvider>().categories.where((c) => c.count > 0 && c.category != 'legacy').toList()
      ..sort((a, b) => b.count.compareTo(a.count));
    return server.isEmpty ? _categoryIcons.keys.toList() : server.map((c) => c.category).toList();
  }

  @override
  Widget build(BuildContext context) {
    final ts = textScaleOf(context);
    return SizedBox(
      height: 72 + 20 * ts,
      child: ListView(
        padding: EdgeInsets.symmetric(horizontal: math.max(8, side - 8)),
        scrollDirection: Axis.horizontal,
        children: [
          _CategoryButton(icon: Icons.grid_view_outlined, label: 'الكل', selected: selected == null, onTap: () => onSelect(null)),
          for (final c in _keys(context))
            _CategoryButton(
              icon: _categoryIcons[c] ?? Icons.category_outlined,
              label: categoryLabel(c),
              selected: selected == c,
              onTap: () => onSelect(c),
            ),
        ],
      ),
    );
  }
}

class _CategoryButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _CategoryButton({required this.icon, required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        child: GestureDetector(
          onTap: onTap,
          child: SizedBox(
            width: 78,
            child: Column(children: [
              AnimatedContainer(
                duration: const Duration(milliseconds: 500),
                curve: Curves.easeInOut,
                width: 60,
                height: 60,
                decoration: BoxDecoration(
                  color: selected ? violet1 : Colors.white,
                  borderRadius: BorderRadius.circular(15),
                ),
                child: Icon(icon, color: selected ? Colors.white : violet1),
              ),
              const SizedBox(height: 5),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: 'Beiruti',
                  fontSize: 12,
                  color: Colors.white,
                  fontWeight: selected ? FontWeight.bold : FontWeight.normal,
                ),
              ),
            ]),
          ),
        ),
      );
}

/// Horizontal list of the large "المنتجات الرائجة" cards.
class _TrendingRow extends StatelessWidget {
  final List<Product> products;
  final double side;
  final double width;
  const _TrendingRow({required this.products, required this.side, required this.width});

  @override
  Widget build(BuildContext context) {
    final ts = textScaleOf(context);
    final cardW = (width * 0.6).clamp(190.0, 250.0);
    final height = cardW * 1.05 + 92 * ts + 47 * math.max(1, ts) + 50;
    return SizedBox(
      height: height,
      child: ListView.separated(
        padding: EdgeInsets.symmetric(horizontal: side),
        scrollDirection: Axis.horizontal,
        itemCount: products.length,
        separatorBuilder: (_, __) => const SizedBox(width: 14),
        itemBuilder: (_, i) => SizedBox(width: cardW, child: _TrendingCard(product: products[i])),
      ),
    );
  }
}

class _TrendingCard extends StatelessWidget {
  final Product product;
  const _TrendingCard({required this.product});

  bool get _isNew => product.createdAt != null && DateTime.now().difference(product.createdAt!).inDays <= 30;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 12, bottom: 14),
        child: GestureDetector(
          onTap: () => openProduct(context, product),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(5)),
                  color: Colors.white,
                  boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.15), offset: const Offset(0, 4), blurRadius: 8, spreadRadius: 1)],
                ),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Expanded(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Stack(fit: StackFit.expand, children: [
                        ProductImagePreview(url: product.image, height: double.infinity),
                        Positioned(
                          top: 0,
                          left: 0,
                          right: 0,
                          child: Row(children: [
                            if (_isNew)
                              Padding(
                                padding: const EdgeInsetsDirectional.only(start: 6),
                                child: Container(
                                  padding: const EdgeInsets.all(10),
                                  decoration: const BoxDecoration(shape: BoxShape.circle, color: Colors.pink),
                                  child: const Text('جديد',
                                      style: TextStyle(fontFamily: 'Beiruti', color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12)),
                                ),
                              ),
                            const Spacer(),
                            FavoriteHeart(productId: product.id, size: 28),
                          ]),
                        ),
                      ]),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(product.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 16, fontFamily: 'Beiruti', fontWeight: FontWeight.bold, height: 1.3)),
                      if (product.category.isNotEmpty)
                        Text(categoryLabel(product.category),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 14, fontFamily: 'Beiruti', fontWeight: FontWeight.bold, color: Colors.black45)),
                      Text(fmtDa(product.price),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(color: greenN, fontFamily: 'Beiruti', fontWeight: FontWeight.bold, fontSize: 14)),
                    ]),
                  ),
                ]),
              ),
            ),
            BuyNowStrip(radius: 8, onTap: () => openProduct(context, product)),
          ]),
        ),
      );
}

class _OfferBanner extends StatelessWidget {
  const _OfferBanner();
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(color: maincolor.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(10)),
        child: Row(children: [
          ConstrainedBox(
            constraints: const BoxConstraints(maxHeight: 90, maxWidth: 110),
            child: Image.asset('assets/specialOffer.png', fit: BoxFit.contain),
          ),
          const SizedBox(width: 10),
          const Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('عروض حصرية',
                  style: TextStyle(fontSize: 18, fontFamily: 'Beiruti', fontWeight: FontWeight.bold, color: Colors.white)),
              Text('احصل على عروض حصرية من خلال التطبيق.',
                  style: TextStyle(fontSize: 14, fontFamily: 'Beiruti', fontWeight: FontWeight.bold, color: Colors.white)),
            ]),
          ),
        ]),
      );
}

class _HomeShimmer extends StatelessWidget {
  final double width;
  const _HomeShimmer({required this.width});

  @override
  Widget build(BuildContext context) {
    Widget box(double h, {double? w, double r = 5}) => Container(
          height: h,
          width: w,
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(r)),
        );
    return Shimmer.fromColors(
      baseColor: Colors.grey[300]!,
      highlightColor: Colors.grey[100]!,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        box(math.min(200, width * 0.5), w: double.infinity, r: 15),
        const SizedBox(height: 20),
        box(20, w: 100),
        const SizedBox(height: 10),
        Row(children: [
          Expanded(child: box(260)),
          const SizedBox(width: 10),
          Expanded(child: box(260)),
        ]),
      ]),
    );
  }
}

/// Product tile kept for callers of the previous API.
class ProductCard extends StatelessWidget {
  final Product product;
  const ProductCard({super.key, required this.product});

  @override
  Widget build(BuildContext context) => HomeGridTile(product: product);
}
