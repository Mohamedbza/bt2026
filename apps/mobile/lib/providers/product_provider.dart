import 'package:business_titans/Features/home/model/product.dart';
import 'package:business_titans/services/api.dart';
import 'package:flutter/material.dart';

/// Search / filter options for `GET /v1/products`.
class ProductQuery {
  final String? q;
  final String? category;
  final int? minPrice;
  final int? maxPrice;

  /// newest | price_asc | price_desc | rating
  final String sort;
  const ProductQuery({this.q, this.category, this.minPrice, this.maxPrice, this.sort = 'newest'});

  Map<String, dynamic> toQuery(int page, int pageSize) => {
        'q': q,
        'category': category,
        'minPrice': minPrice,
        'maxPrice': maxPrice,
        'sort': sort,
        'page': page,
        'pageSize': pageSize,
      };

  String get key => '${q ?? ''}|${category ?? ''}|${minPrice ?? ''}|${maxPrice ?? ''}|$sort';
}

/// A list of products loaded page by page from the server.
class ProductFeed extends ChangeNotifier {
  final ProductQuery query;
  final int pageSize;
  ProductFeed(this.query, {this.pageSize = 20});

  final List<Product> items = [];
  int total = 0;
  int _page = 0;
  bool loading = false;
  String? error;

  bool get hasMore => _page == 0 || items.length < total;
  bool get isEmpty => items.isEmpty;

  Future<void> refresh() async {
    _page = 0;
    items.clear();
    total = 0;
    await loadMore();
  }

  Future<void> loadMore() async {
    if (loading || (!hasMore && _page > 0)) return;
    loading = true;
    error = null;
    notifyListeners();
    try {
      final page = Paged.parse(await Api.get('/products', query: query.toQuery(_page + 1, pageSize)), Product.fromJson);
      items.addAll(page.items);
      total = page.total;
      _page = page.page;
    } catch (e) {
      error = ApiException.from(e).message;
    } finally {
      loading = false;
      notifyListeners();
    }
  }
}

/// Catalogue state shared by home, categories and "see all".
class ProductProvider with ChangeNotifier {
  ProductFeed _latest = ProductFeed(const ProductQuery(), pageSize: 20);
  List<Product> _trending = [];
  final Map<String, ProductFeed> _byCategory = {};
  List<({String category, int count})> _categories = [];

  ProductProvider() {
    _latest.addListener(notifyListeners);
  }

  // Feed of all products, newest first ("آخر الإضافات" / "عرض الكل").
  ProductFeed get latestFeed => _latest;
  List<Product> get allProducts => _latest.items;
  List<Product> get latestProducts => _latest.items;
  bool get isLoading => _latest.loading && _latest.isEmpty;
  bool get isLoadingMore => _latest.loading && !_latest.isEmpty;
  bool get hasNextPage => _latest.hasMore;
  int get totalProducts => _latest.total;
  String? get error => _latest.error;

  /// Best-rated products ("المنتجات الرائجة").
  List<Product> get first10Products => _trending;

  List<({String category, int count})> get categories => _categories;

  Future<void> fetchAllProducts() async {
    _latest.removeListener(notifyListeners);
    _latest = ProductFeed(const ProductQuery(), pageSize: 20)..addListener(notifyListeners);
    await _latest.refresh();
  }

  Future<void> loadMoreProducts() => _latest.loadMore();

  Future<void> fetchFirst10Products() async {
    try {
      final page = Paged.parse(
          await Api.get('/products', query: const ProductQuery(sort: 'rating').toQuery(1, 10)), Product.fromJson);
      _trending = page.items;
      notifyListeners();
    } catch (_) {}
  }

  Future<void> fetchCategories() async {
    try {
      final data = await Api.get('/products/categories');
      _categories = [
        for (final c in (data is List ? data : const []).whereType<Map>())
          (category: '${c['category']}', count: c['count'] is num ? (c['count'] as num).toInt() : 0),
      ];
      notifyListeners();
    } catch (_) {}
  }

  /// Products of one category, cached for the session.
  ProductFeed category(String category) => _byCategory.putIfAbsent(category, () {
        final feed = ProductFeed(ProductQuery(category: category))..addListener(notifyListeners);
        Future.microtask(feed.loadMore);
        return feed;
      });

  /// Everything the home screen needs, in parallel.
  Future<void> loadHome() async {
    for (final f in _byCategory.values) {
      f.removeListener(notifyListeners);
    }
    _byCategory.clear();
    await Future.wait([fetchAllProducts(), fetchFirst10Products(), fetchCategories()]);
  }
}
