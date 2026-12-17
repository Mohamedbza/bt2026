import 'dart:async';
import 'dart:convert';

import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/home/model/product.dart';
import 'package:business_titans/Features/home/view/product_image_preview.dart';
import 'package:business_titans/Features/product/view/products_details.dart';
import 'package:business_titans/common/legacy_ui/home_widgets.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/product_provider.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

enum _Sort { relevance, priceLow, priceHigh, rating }

const _sortLabels = {
  _Sort.relevance: 'الأحدث',
  _Sort.priceLow: 'السعر: من الأقل',
  _Sort.priceHigh: 'السعر: من الأعلى',
  _Sort.rating: 'الأعلى تقييمًا',
};

const _categories = ['manswear', 'womenswear', 'accessories', 'furniture', 'electromenager', 'electronics', 'sports', 'books'];

/// Categories that have products, from the server (built-in list until loaded).
List<String> _categoryKeys(BuildContext context) {
  final server = context.read<ProductProvider>().categories.where((c) => c.count > 0 && c.category != 'legacy').map((c) => c.category).toList();
  return server.isEmpty ? _categories : server;
}

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  static const _prefsKey = 'recent_searches';
  final _controller = TextEditingController();
  final _focus = FocusNode();
  Timer? _debounce;

  String _query = '';
  String? _category;
  RangeValues? _price; // null = any price
  _Sort _sort = _Sort.relevance;
  List<String> _recent = [];
  bool _isGridView = true;

  // Inline filter panel (edited values, applied with "تطبيق الفلاتر").
  bool _showFilters = false;
  String? _draftCategory;
  RangeValues? _draftPrice;
  _Sort _draftSort = _Sort.relevance;

  @override
  void initState() {
    super.initState();
    _loadRecent();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final p = context.read<ProductProvider>();
      if (p.categories.isEmpty) p.fetchCategories();
      _focus.requestFocus();
    });
  }

  // Results come from the server, one page at a time; a new feed is started
  // whenever the text or a filter changes.
  ProductFeed? _feed;
  String? _feedKey;

  ProductQuery get _currentQuery => ProductQuery(
        q: _query.isEmpty ? null : _query,
        category: _category,
        minPrice: _price?.start.round(),
        maxPrice: _price?.end.round(),
        sort: switch (_sort) {
          _Sort.priceLow => 'price_asc',
          _Sort.priceHigh => 'price_desc',
          _Sort.rating => 'rating',
          _Sort.relevance => 'newest',
        },
      );

  void _syncFeed(bool showStart) {
    final key = showStart ? null : _currentQuery.key;
    if (key == _feedKey) return;
    _feedKey = key;
    final old = _feed;
    _feed = key == null ? null : (ProductFeed(_currentQuery)..addListener(_onFeed));
    WidgetsBinding.instance.addPostFrameCallback((_) {
      old?.removeListener(_onFeed);
      old?.dispose();
      _feed?.refresh();
    });
  }

  void _onFeed() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _feed?.removeListener(_onFeed);
    _feed?.dispose();
    _debounce?.cancel();
    _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _loadRecent() async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final list = List<String>.from(json.decode(prefs.getString(_prefsKey) ?? '[]'));
      if (mounted) setState(() => _recent = list);
    } catch (_) {
      await prefs.remove(_prefsKey);
    }
  }

  /// Saved only when the user commits a search (submit or tapping a result).
  Future<void> _remember(String q) async {
    q = q.trim();
    if (q.length < 2) return;
    final list = [q, ..._recent.where((r) => r != q)].take(10).toList();
    setState(() => _recent = list);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefsKey, json.encode(list));
  }

  Future<void> _clearRecent() async {
    setState(() => _recent = []);
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_prefsKey);
  }

  void _onChanged(String v) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 250), () {
      if (mounted) setState(() => _query = v.trim());
    });
  }

  void _useQuery(String q) {
    _controller.text = q;
    _controller.selection = TextSelection.collapsed(offset: q.length);
    _debounce?.cancel();
    setState(() => _query = q);
    _focus.unfocus();
  }

  bool get _filtering => _category != null || _price != null || _sort != _Sort.relevance;

  void _toggleFilters() {
    setState(() {
      _showFilters = !_showFilters;
      if (_showFilters) {
        _draftCategory = _category;
        _draftPrice = _price;
        _draftSort = _sort;
        _focus.unfocus();
      }
    });
  }

  void _applyFilters(double maxPrice) {
    setState(() {
      _category = _draftCategory;
      _sort = _draftSort;
      final p = _draftPrice;
      _price = p == null || (p.start <= 0 && p.end >= maxPrice) ? null : p;
      _showFilters = false;
    });
  }

  void _clearFilters() => setState(() {
        _category = null;
        _price = null;
        _sort = _Sort.relevance;
        _draftCategory = null;
        _draftPrice = null;
        _draftSort = _Sort.relevance;
      });

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ProductProvider>();
    final all = provider.allProducts;
    final top = all.isEmpty ? 0 : all.map((p) => p.price).reduce((a, b) => a > b ? a : b);
    final maxPrice = top < 50000 ? 50000.0 : (top / 1000).ceil() * 1000.0;
    final showStart = _query.isEmpty && !_filtering;
    _syncFeed(showStart);
    final feed = _feed;
    final results = feed?.items ?? const <Product>[];
    final searching = feed != null && (feed.loading || (feed.isEmpty && feed.hasMore && feed.error == null));

    final screenW = MediaQuery.sizeOf(context).width;
    final side = storeSidePadding(screenW, min: 16);

    return Scaffold(
      backgroundColor: Colors.grey[100],
      body: Column(children: [
        _searchHeader(side),
        _filterPanel(side, maxPrice),
        Expanded(
          child: showStart
              ? _start(side)
              : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Container(
                    color: Colors.white,
                    padding: EdgeInsets.fromLTRB(side, 12, side, 12),
                    child: Row(children: [
                      Text('النتائج (${feed?.total ?? 0})',
                          style: const TextStyle(fontFamily: 'Beiruti', fontSize: 16, fontWeight: FontWeight.bold)),
                      if (searching) ...[
                        const SizedBox(width: 8),
                        const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
                      ],
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _query.isNotEmpty ? 'للبحث: "$_query"' : '',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.end,
                          style: TextStyle(fontFamily: 'Beiruti', fontSize: 14, color: Colors.grey[600]),
                        ),
                      ),
                      if (_filtering)
                        TextButton(
                          onPressed: _clearFilters,
                          child: Text('إزالة الفلاتر', style: TextStyle(fontFamily: 'Beiruti', color: violet1)),
                        ),
                    ]),
                  ),
                  const Divider(height: 1),
                  Expanded(
                    child: results.isEmpty
                        ? (searching
                            ? _loading()
                            : feed?.error != null
                                ? Center(
                                    child: SingleChildScrollView(
                                      child: StoreMessage(
                                        icon: Icons.cloud_off_rounded,
                                        title: 'تعذر البحث',
                                        text: feed!.error!,
                                        action: LegacyButton(label: 'إعادة المحاولة', onPressed: feed.refresh),
                                      ),
                                    ),
                                  )
                                : _noResults())
                        : _results(results, feed!, side),
                  ),
                ]),
        ),
      ]),
    );
  }

  Widget _searchHeader(double side) => Container(
        padding: EdgeInsets.fromLTRB(side - 8 < 8 ? 8 : side - 8, MediaQuery.paddingOf(context).top + 6, side - 8 < 8 ? 8 : side - 8, 16),
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: [maincolor, violet1], begin: Alignment.topLeft, end: Alignment.bottomRight),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 10, offset: const Offset(0, 5))],
        ),
        child: Column(children: [
          Row(children: [
            IconButton(
              tooltip: 'رجوع',
              icon: const Icon(Icons.arrow_back_ios, color: Colors.white),
              onPressed: () => Navigator.pop(context),
            ),
            const Spacer(),
            IconButton(
              tooltip: _isGridView ? 'عرض كقائمة' : 'عرض كشبكة',
              icon: Icon(_isGridView ? Icons.view_list : Icons.grid_view, color: Colors.white),
              onPressed: () => setState(() => _isGridView = !_isGridView),
            ),
            IconButton(
              tooltip: 'الفلاتر',
              icon: Badge(
                isLabelVisible: _filtering,
                smallSize: 8,
                backgroundColor: Colors.amber,
                child: Icon(Icons.tune, color: _showFilters ? Colors.amber : Colors.white),
              ),
              onPressed: _toggleFilters,
            ),
          ]),
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Container(
              constraints: const BoxConstraints(minHeight: 50),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(15),
                boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 10, offset: const Offset(0, 5))],
              ),
              child: Row(children: [
                const SizedBox(width: 16),
                const Icon(Icons.search, color: Colors.grey, size: 20),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _controller,
                    focusNode: _focus,
                    textInputAction: TextInputAction.search,
                    style: const TextStyle(fontFamily: 'Beiruti', fontSize: 16),
                    decoration: const InputDecoration(
                      hintText: 'ابحث عن منتجات، أزياء، إلكترونيات...',
                      hintMaxLines: 1,
                      hintStyle: TextStyle(color: Colors.grey, fontFamily: 'Beiruti', fontSize: 14),
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      filled: false,
                      isDense: true,
                      contentPadding: EdgeInsets.symmetric(vertical: 14),
                    ),
                    onChanged: (v) {
                      _onChanged(v);
                      setState(() {}); // clear button visibility
                    },
                    onSubmitted: (v) {
                      _useQuery(v.trim());
                      _remember(v);
                    },
                  ),
                ),
                if (_controller.text.isNotEmpty)
                  IconButton(
                    tooltip: 'مسح',
                    icon: const Icon(Icons.close_rounded, color: Colors.grey),
                    onPressed: () {
                      _controller.clear();
                      _useQuery('');
                      _focus.requestFocus();
                    },
                  )
                else
                  const SizedBox(width: 12),
              ]),
            ),
          ),
        ]),
      );

  Widget _filterPanel(double side, double maxPrice) {
    final price = _draftPrice ?? RangeValues(0, maxPrice);
    return AnimatedSize(
      duration: const Duration(milliseconds: 300),
      curve: Curves.easeInOut,
      alignment: Alignment.topCenter,
      child: !_showFilters
          ? const SizedBox(width: double.infinity)
          : Container(
              width: double.infinity,
              color: Colors.white,
              constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.45),
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(side, 14, side, 14),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const _PanelTitle('ترتيب حسب:'),
                  Wrap(spacing: 8, runSpacing: 4, children: [
                    for (final s in _Sort.values)
                      _chip(_sortLabels[s]!, _draftSort == s, () => setState(() => _draftSort = s)),
                  ]),
                  const SizedBox(height: 12),
                  Row(children: [
                    const _PanelTitle('السعر:'),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text('${fmtDa(price.start)} – ${fmtDa(price.end)}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.end,
                          style: TextStyle(fontFamily: 'Beiruti', color: Colors.grey[700])),
                    ),
                  ]),
                  RangeSlider(
                    values: price,
                    min: 0,
                    max: maxPrice,
                    divisions: 50,
                    activeColor: violet1,
                    onChanged: (v) => setState(() => _draftPrice = v),
                  ),
                  const _PanelTitle('الفئة:'),
                  Wrap(spacing: 8, runSpacing: 4, children: [
                    _chip('الكل', _draftCategory == null, () => setState(() => _draftCategory = null)),
                    for (final c in _categoryKeys(context))
                      _chip(categoryLabel(c), _draftCategory == c, () => setState(() => _draftCategory = c)),
                  ]),
                  const SizedBox(height: 14),
                  Wrap(spacing: 10, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
                    LegacyButton(label: 'تطبيق الفلاتر', onPressed: () => _applyFilters(maxPrice)),
                    TextButton(
                      onPressed: () => setState(() {
                        _draftCategory = null;
                        _draftPrice = null;
                        _draftSort = _Sort.relevance;
                      }),
                      child: const Text('إعادة تعيين', style: TextStyle(fontFamily: 'Beiruti', color: Colors.grey)),
                    ),
                  ]),
                ]),
              ),
            ),
    );
  }

  Widget _chip(String label, bool selected, VoidCallback onTap) => FilterChip(
        label: Text(label,
            style: TextStyle(fontFamily: 'Beiruti', color: selected ? Colors.white : Colors.black87, fontSize: 12)),
        selected: selected,
        showCheckmark: false,
        onSelected: (_) => onTap(),
        backgroundColor: Colors.grey[200],
        selectedColor: violet1,
        side: BorderSide.none,
      );

  Widget _start(double side) => ListView(
        padding: EdgeInsets.fromLTRB(side, 16, side, 24),
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        children: [
          if (_recent.isNotEmpty) ...[
            Row(children: [
              const Expanded(
                child: Text('عمليات البحث الأخيرة', style: TextStyle(fontFamily: 'Beiruti', fontSize: 16, fontWeight: FontWeight.bold)),
              ),
              TextButton(
                onPressed: _clearRecent,
                child: const Text('مسح الكل', style: TextStyle(fontFamily: 'Beiruti', color: Colors.grey)),
              ),
            ]),
            Wrap(spacing: 8, runSpacing: 4, children: [
              for (final r in _recent)
                ActionChip(
                  avatar: const Icon(Icons.history_rounded, size: 18, color: Colors.grey),
                  label: Text(r, style: const TextStyle(fontFamily: 'Beiruti')),
                  backgroundColor: Colors.white,
                  onPressed: () => _useQuery(r),
                ),
            ]),
            const Divider(height: 32),
          ] else
            const SizedBox(height: 24),
          Icon(Icons.search, size: 80, color: Colors.grey[400]),
          const SizedBox(height: 16),
          Text('ابحث عن منتجاتك المفضلة',
              textAlign: TextAlign.center,
              style: TextStyle(fontFamily: 'Beiruti', fontSize: 20, fontWeight: FontWeight.bold, color: Colors.grey[600])),
          const SizedBox(height: 8),
          Text('استخدم شريط البحث أعلاه للعثور على منتجات رائعة',
              textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Beiruti', fontSize: 14, color: Colors.grey[500])),
          const SizedBox(height: 24),
          Wrap(alignment: WrapAlignment.center, spacing: 12, runSpacing: 8, children: [
            for (final c in _categoryKeys(context))
              ActionChip(
                label: Text(categoryLabel(c), style: const TextStyle(fontFamily: 'Beiruti')),
                backgroundColor: violet1.withValues(alpha: 0.1),
                side: BorderSide.none,
                onPressed: () {
                  _focus.unfocus();
                  setState(() => _category = c);
                },
              ),
          ]),
        ],
      );

  Widget _loading() => Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          CircularProgressIndicator(color: maincolor),
          const SizedBox(height: 16),
          const Text('جاري البحث...', style: TextStyle(fontFamily: 'Beiruti', fontSize: 16, color: Colors.grey)),
        ]),
      );

  Widget _noResults() => ListView(
        padding: const EdgeInsets.symmetric(vertical: 40),
        children: [
          StoreMessage(
            icon: Icons.search_off,
            title: 'لا توجد نتائج',
            text: _query.isNotEmpty
                ? 'لم نعثر على أي منتجات تطابق "$_query"'
                : 'جرّب فئة أخرى أو أزل الفلاتر.',
            action: LegacyButton(
              label: _filtering ? 'إزالة الفلاتر' : 'مسح البحث',
              onPressed: () {
                if (_filtering) {
                  _clearFilters();
                } else {
                  _controller.clear();
                  _useQuery('');
                  _focus.requestFocus();
                }
              },
            ),
          ),
        ],
      );

  Widget _results(List<Product> results, ProductFeed feed, double side) {
    void open(Product p) {
      _remember(_query);
      Navigator.push(context, MaterialPageRoute(builder: (_) => ProductDetailsPage(product: p)));
    }

    void maybeLoadMore(int i) {
      if (i == results.length - 1 && results.length < feed.total && !feed.loading) {
        WidgetsBinding.instance.addPostFrameCallback((_) => feed.loadMore());
      }
    }

    if (_isGridView) {
      return LayoutBuilder(
        builder: (context, c) => GridView.builder(
          padding: EdgeInsets.fromLTRB(side, 16, side, 24),
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          gridDelegate: storeGridDelegate(context, width: c.maxWidth - side * 2, spacing: 16, runSpacing: 16),
          itemCount: results.length,
          itemBuilder: (_, i) {
            maybeLoadMore(i);
            return HomeGridTile(product: results[i], onTap: () => open(results[i]));
          },
        ),
      );
    }
    return ListView.builder(
      padding: EdgeInsets.fromLTRB(side, 16, side, 24),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      itemCount: results.length,
      itemBuilder: (_, i) {
        maybeLoadMore(i);
        return _ListCard(product: results[i], onTap: () => open(results[i]));
      },
    );
  }
}

class _PanelTitle extends StatelessWidget {
  final String text;
  const _PanelTitle(this.text);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text(text, style: const TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold, fontSize: 16)),
      );
}

/// Row card of the original list view.
class _ListCard extends StatelessWidget {
  final Product product;
  final VoidCallback onTap;
  const _ListCard({required this.product, required this.onTap});

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 8, offset: const Offset(0, 2))],
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: SizedBox(width: 64, height: 64, child: ProductImagePreview(url: product.image, height: 64)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(product.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.bold, fontSize: 15)),
                  if (product.category.isNotEmpty)
                    Text(categoryLabel(product.category),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontFamily: 'Beiruti', color: Colors.grey[600], fontSize: 12)),
                ]),
              ),
              const SizedBox(width: 8),
              Text(fmtDa(product.price), style: TextStyle(fontFamily: 'Beiruti', color: greenN, fontWeight: FontWeight.bold, fontSize: 15)),
            ]),
          ),
        ),
      );
}
