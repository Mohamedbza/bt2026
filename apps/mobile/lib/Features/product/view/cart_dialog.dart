import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/home/model/product.dart';
import 'package:business_titans/common/checkout_sheet.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/cart_provider.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/services/orders.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

/// Opens the cart dialog. Checkout sends one order per line with one receipt.
Future<void> showCartSheet(BuildContext context) => showDialog<void>(
      context: context,
      builder: (_) => const CartDialog(),
    );

/// The original "سلة الشراء" dialog.
class CartDialog extends StatelessWidget {
  const CartDialog({super.key});

  Future<void> _checkout(BuildContext context) async {
    final cart = context.read<CartProvider>();
    if (!context.read<ClientProvider>().isSignedIn) {
      showMessage(context, 'سجّل الدخول لإتمام الطلب', error: true);
      return;
    }
    final items = cart.items;
    final nav = Navigator.of(context);
    final root = nav.context;
    nav.pop();
    final sent = await showCheckoutSheet(root, title: 'إتمام الطلب', items: items.map(OrderItem.fromCart).toList());
    if (sent) {
      cart.clearCart();
      if (root.mounted) await showOrderSentDialog(root, what: 'طلباتك');
    }
  }

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartProvider>();
    final client = context.watch<ClientProvider>().client;
    final fee = cart.itemCount > 0 ? Fees.productFee(client) : 0;
    final items = cart.items;
    final screen = MediaQuery.sizeOf(context);

    return Dialog(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      insetPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 24),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(15)),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: 520, maxHeight: screen.height * 0.88),
        child: items.isEmpty ? _empty(context) : _full(context, cart, items, fee),
      ),
    );
  }

  Widget _empty(BuildContext context) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 24, 24, 8),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('السلة فارغة', style: TextStyle(fontFamily: 'Beiruti', fontSize: 20, fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          const Icon(Icons.shopping_cart_outlined, size: 64, color: Colors.grey),
          const SizedBox(height: 16),
          const Text('لا توجد منتجات في السلة',
              textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Beiruti', fontSize: 16, color: Colors.grey)),
          const SizedBox(height: 8),
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('إغلاق', style: TextStyle(fontFamily: 'Beiruti', color: Colors.grey, fontSize: 16)),
            ),
          ),
        ]),
      );

  Widget _full(BuildContext context, CartProvider cart, List<CartItem> items, int fee) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          // Title
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(color: violet1.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(10)),
            child: Row(children: [
              Icon(Icons.shopping_cart, color: violet1, size: 24),
              const SizedBox(width: 8),
              const Expanded(
                child: Text('سلة الشراء',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontFamily: 'Beiruti', fontSize: 20, fontWeight: FontWeight.bold)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(color: violet1, borderRadius: BorderRadius.circular(20)),
                child: Text('${cart.totalQuantity} منتج',
                    style: const TextStyle(fontFamily: 'Beiruti', fontSize: 12, color: Colors.white, fontWeight: FontWeight.bold)),
              ),
            ]),
          ),
          const SizedBox(height: 6),
          // Lines
          Flexible(
            child: ListView.builder(
              shrinkWrap: true,
              itemCount: items.length,
              itemBuilder: (_, i) => _CartLine(item: items[i], cart: cart),
            ),
          ),
          const SizedBox(height: 6),
          // Totals
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: violet1.withValues(alpha: 0.05),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: violet1.withValues(alpha: 0.2)),
            ),
            child: Column(children: [
              _SummaryRow(label: 'إجمالي المنتجات:', value: '${cart.totalQuantity} منتج'),
              if (fee > 0) ...[
                const SizedBox(height: 6),
                _SummaryRow(label: 'اشتراك المنتجات (مرة واحدة):', value: fmtDa(fee)),
              ],
              const SizedBox(height: 8),
              Row(children: [
                const Expanded(
                  child: Text('المجموع الكلي:', style: TextStyle(fontFamily: 'Beiruti', fontSize: 18, fontWeight: FontWeight.bold)),
                ),
                Text(fmtDa(cart.totalPrice + fee),
                    style: TextStyle(fontFamily: 'Beiruti', fontSize: 20, fontWeight: FontWeight.bold, color: greenN)),
              ]),
            ]),
          ),
          const SizedBox(height: 8),
          // Actions
          Wrap(
            alignment: WrapAlignment.end,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            runSpacing: 6,
            children: [
              TextButton(
                onPressed: cart.clearCart,
                child: const Text('إفراغ السلة', style: TextStyle(fontFamily: 'Beiruti', color: Colors.red, fontSize: 15)),
              ),
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('إغلاق', style: TextStyle(fontFamily: 'Beiruti', color: Colors.grey, fontSize: 16)),
              ),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: violet1,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(0, 44),
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 10),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
                onPressed: () => _checkout(context),
                child: const Text('إتمام الشراء',
                    style: TextStyle(fontFamily: 'Beiruti', color: Colors.white, fontWeight: FontWeight.bold, fontSize: 16)),
              ),
            ],
          ),
        ]),
      );
}

class _SummaryRow extends StatelessWidget {
  final String label;
  final String value;
  const _SummaryRow({required this.label, required this.value});
  @override
  Widget build(BuildContext context) => Row(children: [
        Expanded(child: Text(label, style: const TextStyle(fontFamily: 'Beiruti', fontSize: 14, color: Colors.grey))),
        Text(value, style: const TextStyle(fontFamily: 'Beiruti', fontSize: 14, fontWeight: FontWeight.bold)),
      ]);
}

class _CartLine extends StatelessWidget {
  final CartItem item;
  final CartProvider cart;
  const _CartLine({required this.item, required this.cart});

  @override
  Widget build(BuildContext context) {
    final img = item.product.image ?? '';
    final hasColor = item.selectedColor != null && item.product.realColors.isNotEmpty;
    final swatch = hasColor ? parseColor(item.selectedColor) : null;

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 6),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        boxShadow: [BoxShadow(color: Colors.grey.withValues(alpha: 0.12), spreadRadius: 1, blurRadius: 4, offset: const Offset(0, 2))],
      ),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 72,
          height: 72,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.grey.withValues(alpha: 0.2)),
          ),
          clipBehavior: Clip.antiAlias,
          child: img.startsWith('http')
              ? CachedNetworkImage(imageUrl: img, fit: BoxFit.cover, errorWidget: (_, __, ___) => const _ImagePlaceholder())
              : const _ImagePlaceholder(),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(item.product.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontFamily: 'Beiruti', fontSize: 15, fontWeight: FontWeight.bold, height: 1.3)),
            const SizedBox(height: 6),
            Wrap(spacing: 6, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
              if (swatch != null)
                Container(
                  width: 20,
                  height: 20,
                  decoration: BoxDecoration(color: swatch, shape: BoxShape.circle, border: Border.all(color: Colors.grey)),
                )
              else if (hasColor)
                _OptionTag('اللون: ${item.selectedColor}'),
              if (item.selectedSize != null) _OptionTag('الحجم: ${item.selectedSize}'),
              if (item.selectedPointure != null) _OptionTag('المقاس: ${item.selectedPointure}'),
            ]),
            const SizedBox(height: 6),
            Text(fmtDa(item.totalPrice),
                style: TextStyle(fontFamily: 'Beiruti', fontSize: 16, fontWeight: FontWeight.bold, color: greenN)),
            if (item.quantity > 1)
              Text('${fmtDa(item.unitPrice)} للقطعة', style: const TextStyle(fontFamily: 'Beiruti', fontSize: 12, color: Colors.grey)),
            const SizedBox(height: 6),
            Row(mainAxisSize: MainAxisSize.min, children: [
              _QtyButton(
                icon: Icons.remove,
                tooltip: 'إنقاص',
                onTap: item.quantity > 1 ? () => cart.updateQuantity(item.uniqueKey, item.quantity - 1) : null,
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 10),
                child: Text('${item.quantity}', style: const TextStyle(fontFamily: 'Beiruti', fontSize: 16, fontWeight: FontWeight.bold)),
              ),
              _QtyButton(
                icon: Icons.add,
                tooltip: 'زيادة',
                onTap: item.quantity < CartProvider.maxQuantity ? () => cart.updateQuantity(item.uniqueKey, item.quantity + 1) : null,
              ),
            ]),
          ]),
        ),
        const SizedBox(width: 6),
        Container(
          decoration: BoxDecoration(color: Colors.red.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
          child: IconButton(
            tooltip: 'حذف',
            onPressed: () => cart.removeFromCart(item.uniqueKey),
            icon: const Icon(Icons.delete_outline, color: Colors.red, size: 20),
          ),
        ),
      ]),
    );
  }
}

class _OptionTag extends StatelessWidget {
  final String text;
  const _OptionTag(this.text);
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: Colors.grey.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(12)),
        child: Text(text, style: const TextStyle(fontFamily: 'Beiruti', fontSize: 12, color: Colors.grey)),
      );
}

class _QtyButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final VoidCallback? onTap;
  const _QtyButton({required this.icon, required this.tooltip, this.onTap});
  @override
  Widget build(BuildContext context) => Material(
        color: onTap == null ? Colors.grey[100] : greenN.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(8),
        child: InkWell(
          borderRadius: BorderRadius.circular(8),
          onTap: onTap,
          child: Tooltip(
            message: tooltip,
            child: SizedBox(
              width: 36,
              height: 36,
              child: Icon(icon, size: 18, color: onTap == null ? Colors.grey : greenN),
            ),
          ),
        ),
      );
}

class _ImagePlaceholder extends StatelessWidget {
  const _ImagePlaceholder();
  @override
  Widget build(BuildContext context) => Container(
        color: Colors.grey[200],
        child: const Icon(Icons.image, color: Colors.grey, size: 32),
      );
}
