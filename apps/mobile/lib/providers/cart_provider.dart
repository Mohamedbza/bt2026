import 'package:business_titans/Features/home/model/product.dart';
import 'package:flutter/foundation.dart';

class CartItem {
  final Product product;
  /// Colour value exactly as listed on the product (sent back with the order).
  final String? selectedColor;
  final String? selectedSize;
  final String? selectedPointure;
  final int quantity;

  const CartItem({
    required this.product,
    this.selectedColor,
    this.selectedSize,
    this.selectedPointure,
    required this.quantity,
  });

  int get unitPrice => product.price;

  /// Item price only. Any activation fee is added once per order at checkout.
  int get totalPrice => product.price * quantity;

  String get uniqueKey => cartKey(product, selectedColor, selectedSize, selectedPointure);

  CartItem copyWith({int? quantity}) => CartItem(
        product: product,
        selectedColor: selectedColor,
        selectedSize: selectedSize,
        selectedPointure: selectedPointure,
        quantity: quantity ?? this.quantity,
      );
}

String cartKey(Product p, String? color, String? size, String? pointure) =>
    '${p.id}_${color ?? 'no_color'}_${size ?? 'no_size'}_${pointure ?? 'no_pointure'}';

class CartProvider with ChangeNotifier {
  static const maxQuantity = 20;
  final Map<String, CartItem> _cartItems = {};

  Map<String, CartItem> get cartItems => _cartItems;
  List<CartItem> get items => _cartItems.values.toList();
  int get itemCount => _cartItems.length;
  int get totalQuantity => _cartItems.values.fold(0, (t, i) => t + i.quantity);
  int get totalPrice => _cartItems.values.fold(0, (t, i) => t + i.totalPrice);

  void addToCart({
    required Product product,
    String? selectedColor,
    String? selectedSize,
    String? selectedPointure,
    required int quantity,
  }) {
    final key = cartKey(product, selectedColor, selectedSize, selectedPointure);
    final existing = _cartItems[key];
    _cartItems[key] = existing != null
        ? existing.copyWith(quantity: (existing.quantity + quantity).clamp(1, maxQuantity))
        : CartItem(
            product: product,
            selectedColor: selectedColor,
            selectedSize: selectedSize,
            selectedPointure: selectedPointure,
            quantity: quantity.clamp(1, maxQuantity),
          );
    notifyListeners();
  }

  void removeFromCart(String key) {
    _cartItems.remove(key);
    notifyListeners();
  }

  void updateQuantity(String key, int newQuantity) {
    final item = _cartItems[key];
    if (item == null) return;
    if (newQuantity <= 0) {
      _cartItems.remove(key);
    } else {
      _cartItems[key] = item.copyWith(quantity: newQuantity.clamp(1, maxQuantity));
    }
    notifyListeners();
  }

  void clearCart() {
    _cartItems.clear();
    notifyListeners();
  }

  bool isInCart(String key) => _cartItems.containsKey(key);

  bool isProductInCart(Product product, String? color, {String? size, String? pointure}) =>
      _cartItems.containsKey(cartKey(product, color, size, pointure));
}
