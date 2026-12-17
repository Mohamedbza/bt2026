import 'dart:typed_data';

import 'package:business_titans/Features/Auth/model/client.dart';
import 'package:business_titans/providers/cart_provider.dart';
import 'package:business_titans/services/api.dart';

/// Activation fees (first purchase on a track, valid one year). Shown as a
/// preview; the server computes the real amount in the quote.
class Fees {
  static const course = 3000;
  static const product = 1500;

  static int courseFee(Client c) => c.course.active ? 0 : course;
  static int productFee(Client c) => c.product.active ? 0 : product;
}

/// One thing to buy, as sent to `/v1/me/orders`.
class OrderItem {
  final String track; // COURSE | PRODUCT | RENEWAL (then [id] is the membership track)
  final String id;
  final int quantity;
  final String? color;
  final String? size;
  final String? shoeSize;

  const OrderItem.course(this.id)
      : track = 'COURSE',
        quantity = 1,
        color = null,
        size = null,
        shoeSize = null;

  const OrderItem.product(this.id, {this.quantity = 1, this.color, this.size, this.shoeSize}) : track = 'PRODUCT';

  /// Membership activation / renewal on its own (one year, fee only). [membership] = COURSE | PRODUCT.
  const OrderItem.renewal(String membership)
      : track = 'RENEWAL',
        id = membership,
        quantity = 1,
        color = null,
        size = null,
        shoeSize = null;

  factory OrderItem.fromCart(CartItem i) => OrderItem.product(i.product.id,
      quantity: i.quantity, color: i.selectedColor, size: i.selectedSize, shoeSize: i.selectedPointure);

  bool get isProduct => track == 'PRODUCT';

  Map<String, dynamic> toJson() => track == 'RENEWAL'
      ? {'track': track, 'membership': id}
      : isProduct
      ? {
          'track': track,
          'productId': id,
          'quantity': quantity,
          if (color != null) 'color': color,
          if (size != null) 'size': size,
          if (shoeSize != null) 'shoeSize': shoeSize,
        }
      : {'track': track, 'courseId': id};
}

class QuoteLine {
  final String title;
  final int quantity;
  final int unitPrice;
  final int activationFee;
  final int lineTotal;
  final String? detail;
  const QuoteLine(this.title, this.quantity, this.unitPrice, this.activationFee, this.lineTotal, this.detail);

  factory QuoteLine.fromJson(Map<String, dynamic> j) {
    int n(String k) => j[k] is num ? (j[k] as num).toInt() : 0;
    final opts = [
      if (j['size'] != null) 'المقاس ${j['size']}',
      if (j['shoeSize'] != null) 'الحذاء ${j['shoeSize']}',
      if (n('quantity') > 1) 'الكمية ${n('quantity')}',
    ];
    return QuoteLine('${j['title'] ?? ''}', n('quantity'), n('unitPrice'), n('activationFee'), n('lineTotal'),
        opts.isEmpty ? null : opts.join(' · '));
  }
}

/// Server-side price of a cart: items + activation fees, never trusted from the app.
class Quote {
  final List<QuoteLine> lines;
  final int subtotal;
  final int activationFees;
  final int total;
  const Quote(this.lines, this.subtotal, this.activationFees, this.total);

  factory Quote.fromJson(Map<String, dynamic> j) {
    int n(String k) => j[k] is num ? (j[k] as num).toInt() : 0;
    return Quote(
      (j['lines'] is List ? j['lines'] as List : const []).whereType<Map>().map((e) => QuoteLine.fromJson(Map<String, dynamic>.from(e))).toList(),
      n('subtotal'),
      n('activationFees'),
      n('total'),
    );
  }
}

class Orders {
  static Future<Quote> quote(List<OrderItem> items) async {
    final data = await Api.post('/me/orders/quote', {'items': items.map((i) => i.toJson()).toList()});
    return Quote.fromJson(Map<String, dynamic>.from(data as Map));
  }

  /// Uploads the payment receipt (jpeg/png/webp) and returns its storage URL.
  static Future<String> uploadReceipt(Uint8List bytes, String filename) {
    final n = filename.toLowerCase();
    final type = n.endsWith('.png') ? 'image/png' : n.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    return Api.upload(bytes, type, 'receipt');
  }

  /// Sends the whole cart as one checkout (one order per line, one receipt).
  static Future<void> checkout({required List<OrderItem> items, required String receiptUrl, String? shippingAddress}) =>
      Api.post('/me/orders', {
        'items': items.map((i) => i.toJson()).toList(),
        'receiptUrl': receiptUrl,
        if (shippingAddress != null && shippingAddress.trim().isNotEmpty) 'shippingAddress': shippingAddress.trim(),
      });

  /// Orders the member already sent (pending ones included).
  static Future<List<MyOrder>> mine({String? status, String? track}) async {
    final data = await Api.get('/me/orders', query: {'status': status, 'track': track, 'pageSize': 100});
    return Paged.parse(data, MyOrder.fromJson).items;
  }
}

class MyOrder {
  final String id;
  final String track;
  final String? courseId;
  final String? productId;
  final String title;
  final int total;
  final String status;
  final String? rejectReason;
  final DateTime createdAt;
  final String? image;

  const MyOrder(this.id, this.track, this.courseId, this.productId, this.title, this.total, this.status, this.rejectReason,
      this.createdAt, this.image);

  factory MyOrder.fromJson(Map<String, dynamic> j) {
    final course = j['course'] is Map ? j['course'] as Map : null;
    final product = j['product'] is Map ? j['product'] as Map : null;
    final imgs = product?['images'];
    return MyOrder(
      '${j['id']}',
      '${j['track']}',
      j['courseId'] as String?,
      j['productId'] as String?,
      '${j['itemTitle'] ?? ''}',
      j['total'] is num ? (j['total'] as num).toInt() : 0,
      '${j['status'] ?? 'PENDING'}',
      j['rejectReason'] as String?,
      DateTime.tryParse('${j['createdAt']}') ?? DateTime.now(),
      course?['imageUrl'] as String? ?? (imgs is List && imgs.isNotEmpty ? '${imgs.first}' : null),
    );
  }
}
