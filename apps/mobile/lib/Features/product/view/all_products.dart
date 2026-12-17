import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/home_widgets.dart';
import 'package:business_titans/providers/product_provider.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

export 'package:business_titans/common/legacy_ui/home_widgets.dart' show ProductGridItem;

/// "عرض جميع المنتجات": every product, newest first, loaded page by page from the server.
class ProductsGridView extends StatefulWidget {
  const ProductsGridView({super.key});

  @override
  State<ProductsGridView> createState() => _ProductsGridViewState();
}

class _ProductsGridViewState extends State<ProductsGridView> {
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.pixels >= _scroll.position.maxScrollExtent - 400) {
        context.read<ProductProvider>().loadMoreProducts();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.watch<ProductProvider>();
    final items = p.allProducts;
    final screenW = MediaQuery.sizeOf(context).width;
    final side = storeSidePadding(screenW, min: 16);
    final contentW = screenW - side * 2;

    return Scaffold(
      backgroundColor: white,
      appBar: AppBar(
        title: const Text(
          'جميع المنتجات',
          style: TextStyle(color: Colors.white, fontFamily: 'Beiruti', fontSize: 20, fontWeight: FontWeight.bold),
        ),
        backgroundColor: violet1,
        foregroundColor: Colors.white,
        centerTitle: true,
        leading: IconButton(
          tooltip: 'رجوع',
          icon: const Icon(Icons.arrow_back_ios_new, color: Colors.white),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          onRefresh: p.fetchAllProducts,
          child: items.isEmpty && p.isLoading
              ? const Center(child: CircularProgressIndicator())
              : items.isEmpty && p.error != null
                  ? ListView(children: [
                      const SizedBox(height: 80),
                      StoreMessage(
                        icon: Icons.cloud_off_rounded,
                        title: 'تعذر تحميل المنتجات',
                        text: p.error!,
                        action: LegacyButton(label: 'إعادة المحاولة', onPressed: p.fetchAllProducts),
                      ),
                    ])
                  : CustomScrollView(controller: _scroll, slivers: [
                      SliverPadding(
                        padding: EdgeInsets.fromLTRB(side, 16, side, 12),
                        sliver: SliverToBoxAdapter(
                          child: Text(
                            'عرض ${items.length} من ${p.totalProducts} منتج',
                            textAlign: TextAlign.center,
                            style: const TextStyle(fontFamily: 'Beiruti', fontSize: 14, fontWeight: FontWeight.bold, color: Colors.grey),
                          ),
                        ),
                      ),
                      SliverPadding(
                        padding: EdgeInsets.symmetric(horizontal: side),
                        sliver: SliverGrid(
                          gridDelegate: storeGridDelegate(context, width: contentW, runSpacing: 24, imageRatio: 0.8, textBlock: 132),
                          delegate: SliverChildBuilderDelegate((_, i) => ProductGridItem(product: items[i]), childCount: items.length),
                        ),
                      ),
                      SliverToBoxAdapter(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Center(
                            child: p.isLoadingMore
                                ? const _LoadingMore()
                                : p.hasNextPage
                                    ? LegacyButton(label: 'عرض المزيد', onPressed: p.loadMoreProducts)
                                    : const SizedBox.shrink(),
                          ),
                        ),
                      ),
                    ]),
        ),
      ),
    );
  }
}

/// The original pulsing "loading more" box.
class _LoadingMore extends StatefulWidget {
  const _LoadingMore();
  @override
  State<_LoadingMore> createState() => _LoadingMoreState();
}

class _LoadingMoreState extends State<_LoadingMore> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
        opacity: Tween<double>(begin: 0.4, end: 1).animate(_c),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 22),
          decoration: BoxDecoration(
            color: Colors.grey[50],
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.grey[200]!),
          ),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 3, color: maincolor)),
            const SizedBox(height: 10),
            Text('جاري تحميل المزيد من المنتجات...',
                textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Beiruti', fontSize: 14, color: Colors.grey[600])),
          ]),
        ),
      );
}
