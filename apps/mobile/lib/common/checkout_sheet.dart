import 'dart:typed_data';

import 'package:business_titans/Features/settings/view/modifyProfile.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/resources/app_theme.dart';
import 'package:business_titans/services/api.dart';
import 'package:business_titans/services/orders.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

const paymentInfoUrl = 'https://businesstitans.pro/pdf/Business%20titans.pdf';

/// Bottom sheet for every purchase: server quote → how to pay → receipt → submit.
/// The receipt is uploaded once, on submit. Returns true when the order was sent.
Future<bool> showCheckoutSheet(
  BuildContext context, {
  required String title,
  required List<OrderItem> items,
  VoidCallback? onSent,
}) async {
  final ok = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _CheckoutSheet(title: title, items: items),
  );
  if (ok == true) onSent?.call();
  return ok ?? false;
}

class _CheckoutSheet extends StatefulWidget {
  final String title;
  final List<OrderItem> items;
  const _CheckoutSheet({required this.title, required this.items});

  @override
  State<_CheckoutSheet> createState() => _CheckoutSheetState();
}

class _CheckoutSheetState extends State<_CheckoutSheet> {
  Uint8List? _bytes;
  String _name = 'receipt.jpg';
  bool _busy = false;
  String? _step;
  late Future<Quote> _quote = Orders.quote(widget.items);

  bool get _needsAddress => widget.items.any((i) => i.isProduct);

  Future<void> _pick() async {
    final img = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 75,
      maxWidth: 1600,
      maxHeight: 1600,
    );
    if (img == null) return;
    final bytes = await img.readAsBytes();
    if (!mounted) return;
    setState(() {
      _bytes = bytes;
      _name = img.name.isEmpty ? 'receipt.jpg' : img.name;
    });
  }

  Future<void> _send(String address) async {
    if (_bytes == null) return;
    setState(() {
      _busy = true;
      _step = 'جارٍ رفع صورة الوصل…';
    });
    try {
      final url = await Orders.uploadReceipt(_bytes!, _name);
      if (!mounted) return;
      setState(() => _step = 'جارٍ إرسال الطلب…');
      await Orders.checkout(items: widget.items, receiptUrl: url, shippingAddress: _needsAddress ? address : null);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) showMessage(context, e.toString(), error: true);
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
          _step = null;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final client = context.watch<ClientProvider>().client;
    final address = (client.shippingAddress ?? '').trim();
    final missingAddress = _needsAddress && address.isEmpty;

    return PopScope(
      canPop: !_busy,
      child: Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(widget.title, style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: Brand.ink)),
            const SizedBox(height: 14),

            // 1. summary (priced by the server)
            FutureBuilder<Quote>(
              future: _quote,
              builder: (context, snap) {
                if (snap.connectionState != ConnectionState.done) {
                  return const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()));
                }
                if (snap.hasError) {
                  return Column(children: [
                    NoteBox(ApiException.from(snap.error!).message,
                        icon: Icons.error_outline_rounded, background: Brand.coralSoft, color: Brand.coral),
                    TextButton(
                      onPressed: () => setState(() => _quote = Orders.quote(widget.items)),
                      child: const Text('إعادة المحاولة'),
                    ),
                  ]);
                }
                final q = snap.data!;
                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(color: Brand.page, borderRadius: BorderRadius.circular(16)),
                  child: Column(children: [
                    for (final l in q.lines)
                      _Line(l.title, l.unitPrice * l.quantity, detail: l.detail),
                    if (q.activationFees > 0)
                      _Line('رسوم التفعيل (سنة)', q.activationFees, detail: 'تُدفع مرة واحدة كل 12 شهرًا'),
                    const Divider(height: 18),
                    Row(children: [
                      const Expanded(child: Text('المبلغ الواجب دفعه', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800))),
                      Text(fmtDa(q.total), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Brand.navy)),
                    ]),
                  ]),
                );
              },
            ),
            const SizedBox(height: 16),

            // 2. how to pay
            const _Step(n: 1, title: 'ادفع المبلغ', text: 'حوّل المبلغ عبر بريدي موب أو إلى الحساب الجاري CCP للشركة.'),
            Padding(
              padding: const EdgeInsetsDirectional.only(start: 40, top: 6, bottom: 8),
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(minimumSize: const Size(0, 42)),
                  onPressed: () => launchUrl(Uri.parse(paymentInfoUrl), mode: LaunchMode.externalApplication),
                  icon: const Icon(Icons.account_balance_outlined, size: 18),
                  label: const Text('معلومات حساب الشركة', style: TextStyle(fontSize: 14)),
                ),
              ),
            ),

            // 3. receipt
            const _Step(n: 2, title: 'أرفق صورة الوصل', text: 'صورة واضحة يظهر فيها المبلغ والتاريخ.'),
            const SizedBox(height: 8),
            Padding(
              padding: const EdgeInsetsDirectional.only(start: 40),
              child: _bytes == null
                  ? InkWell(
                      onTap: _busy ? null : _pick,
                      borderRadius: BorderRadius.circular(16),
                      child: Container(
                        height: 120,
                        decoration: BoxDecoration(
                          color: Brand.navyTint,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: Brand.navy.withValues(alpha: 0.25), width: 1.5),
                        ),
                        child: const Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                          Icon(Icons.add_photo_alternate_outlined, color: Brand.navy, size: 32),
                          SizedBox(height: 6),
                          Text('اختر صورة الوصل', style: TextStyle(color: Brand.navy, fontWeight: FontWeight.w700, fontSize: 15)),
                        ]),
                      ),
                    )
                  : Row(children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Image.memory(_bytes!, width: 84, height: 84, fit: BoxFit.cover),
                      ),
                      const SizedBox(width: 12),
                      const Expanded(
                        child: Text('تم اختيار الصورة. تأكد أنها واضحة قبل الإرسال.', style: TextStyle(color: Brand.ink2, fontSize: 14)),
                      ),
                      TextButton(onPressed: _busy ? null : _pick, child: const Text('تغيير')),
                    ]),
            ),
            const SizedBox(height: 16),

            // 4. address (products)
            if (_needsAddress) ...[
              const _Step(n: 3, title: 'عنوان التوصيل', text: ''),
              Padding(
                padding: const EdgeInsetsDirectional.only(start: 40, top: 4),
                child: missingAddress
                    ? NoteBox('أضف عنوان التوصيل في ملفك الشخصي قبل الطلب.',
                        icon: Icons.location_off_outlined, background: Brand.amberSoft, color: Brand.amberInk)
                    : Row(children: [
                        const Icon(Icons.location_on_outlined, color: Brand.navy, size: 20),
                        const SizedBox(width: 6),
                        Expanded(child: Text(address, style: const TextStyle(fontSize: 15, color: Brand.ink))),
                        TextButton(
                          onPressed: _busy ? null : () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ModifyProfile())),
                          child: const Text('تعديل'),
                        ),
                      ]),
              ),
              if (missingAddress)
                Padding(
                  padding: const EdgeInsetsDirectional.only(start: 40, top: 8),
                  child: OutlinedButton.icon(
                    onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ModifyProfile())),
                    icon: const Icon(Icons.edit_location_alt_outlined),
                    label: const Text('إضافة العنوان'),
                  ),
                ),
              const SizedBox(height: 16),
            ],

            if (_step != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(_step!, textAlign: TextAlign.center, style: const TextStyle(color: Brand.ink2)),
              ),
            BusyButton(
              label: _bytes == null ? 'أرفق صورة الوصل أولًا' : 'إرسال الطلب',
              icon: Icons.send_rounded,
              busy: _busy,
              onPressed: _bytes == null || missingAddress ? null : () => _send(address),
            ),
            const SizedBox(height: 8),
            const Text(
              'يُراجع فريقنا الوصل ويؤكد طلبك، وتصلك رسالة في الإشعارات.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Brand.ink3, fontSize: 13),
            ),
          ]),
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  final String label;
  final num amount;
  final String? detail;
  const _Line(this.label, this.amount, {this.detail});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(label, style: const TextStyle(fontSize: 15, color: Brand.ink, fontWeight: FontWeight.w600)),
              if (detail != null) Text(detail!, style: const TextStyle(fontSize: 13, color: Brand.ink3)),
            ]),
          ),
          Text(fmtDa(amount), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Brand.ink)),
        ]),
      );
}

class _Step extends StatelessWidget {
  final int n;
  final String title;
  final String text;
  const _Step({required this.n, required this.title, required this.text});

  @override
  Widget build(BuildContext context) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 28,
          height: 28,
          alignment: Alignment.center,
          decoration: const BoxDecoration(color: Brand.navy, shape: BoxShape.circle),
          child: Text('$n', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Brand.ink)),
            if (text.isNotEmpty) Text(text, style: const TextStyle(fontSize: 14, color: Brand.ink2)),
          ]),
        ),
      ]);
}

/// Shown after an order was sent.
Future<void> showOrderSentDialog(BuildContext context, {required String what}) => showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        icon: const IconTile(icon: Icons.check_rounded, size: 56, background: Brand.mintSoft, color: Brand.mint),
        title: const Text('تم إرسال طلبك'),
        content: Text('سنراجع وصل الدفع ونؤكد $what في أقرب وقت. ستجد التحديث في الإشعارات.', textAlign: TextAlign.center),
        actions: [ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('حسنًا'))],
      ),
    );
