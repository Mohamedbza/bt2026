import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/profile_widgets.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/services/api.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

/// Same default as the server (MIN_WITHDRAWAL); the server has the final word.
const minWithdrawal = 1000;

class WithdrawalRequest extends StatefulWidget {
  const WithdrawalRequest({super.key});

  @override
  State<WithdrawalRequest> createState() => _WithdrawalRequestState();
}

class _WithdrawalRequestState extends State<WithdrawalRequest> {
  final _formKey = GlobalKey<FormState>();
  final _fullName = TextEditingController();
  final _rip = TextEditingController();
  final _key = TextEditingController();
  final _address = TextEditingController();
  final _amount = TextEditingController();
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final provider = context.read<ClientProvider>();
    _address.text = provider.client.shippingAddress ?? '';
    // make sure the balance shown is the current one
    WidgetsBinding.instance.addPostFrameCallback((_) => provider.refreshUserData(force: true));
  }

  @override
  void dispose() {
    for (final c in [_fullName, _rip, _key, _address, _amount]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _busy = true);
    try {
      await context.read<ClientProvider>().requestWithdrawal(
            fullName: _fullName.text,
            ripNumber: _rip.text,
            key: _key.text,
            address: _address.text,
            amount: int.parse(_amount.text),
          );
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          icon: Icon(Icons.check_circle_rounded, color: greenN, size: 56),
          title: const Text('تم إرسال طلب السحب', style: TextStyle(fontFamily: legacyFont, fontWeight: FontWeight.bold)),
          content: const Text(
            'سنراجع طلبك خلال 24 إلى 48 ساعة، وستصلك رسالة عند تحويل المبلغ.',
            textAlign: TextAlign.center,
            style: TextStyle(fontFamily: legacyFont, fontSize: 16),
          ),
          actions: [
            ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('حسنًا')),
          ],
        ),
      );
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) showMessage(context, ApiException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ClientProvider>();
    final balance = provider.client.balance;
    final canSubmit = balance > 0 && !_busy;

    return Scaffold(
      backgroundColor: Colors.grey[50],
      appBar: AppBar(
        backgroundColor: violet1,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
        title: const Text(
          'سحب الأرباح',
          style: TextStyle(fontFamily: legacyFont, fontWeight: FontWeight.bold, fontSize: 20, color: Colors.white),
        ),
      ),
      body: DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [violet1.withValues(alpha: 0.1), Colors.grey[50]!],
          ),
        ),
        child: SafeArea(
          child: Form(
            key: _formKey,
            child: ListView(
              padding: const EdgeInsets.all(20),
              children: [
                ProfileMaxWidth(
                  maxWidth: 560,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    _BalanceCard(balance: balance, loading: provider.isLoading),
                    const SizedBox(height: 30),
                    _FormCard(children: [
                      _Field(
                        controller: _fullName,
                        label: 'الاسم الكامل',
                        hint: 'الاسم واللقب كما في الحساب',
                        icon: Icons.person_outline,
                        validator: (v) => (v ?? '').trim().length < 3 ? 'من فضلك أدخل اسمك الكامل' : null,
                      ),
                      _Field(
                        controller: _rip,
                        label: 'رقم الحساب (CCP / RIP)',
                        hint: 'أرقام فقط',
                        icon: Icons.account_balance,
                        digits: true,
                        maxLength: 20,
                        validator: (v) => RegExp(r'^\d{10,20}$').hasMatch(v ?? '') ? null : 'رقم الحساب من 10 إلى 20 رقمًا',
                      ),
                      _Field(
                        controller: _key,
                        label: 'مفتاح الحساب',
                        hint: 'رقمان',
                        icon: Icons.key,
                        digits: true,
                        maxLength: 2,
                        validator: (v) => (v ?? '').length != 2 ? 'المفتاح رقمان' : null,
                      ),
                      _Field(
                        controller: _amount,
                        label: 'قيمة المال المراد تحويلها',
                        hint: 'مثال: 5000',
                        icon: Icons.attach_money,
                        digits: true,
                        suffix: TextButton(
                          onPressed: balance > 0 ? () => _amount.text = '$balance' : null,
                          child: const Text('الكل', style: TextStyle(fontFamily: legacyFont, fontWeight: FontWeight.bold)),
                        ),
                        validator: (v) {
                          final n = int.tryParse(v ?? '');
                          if (n == null || n <= 0) return 'من فضلك أدخل قيمة المال المراد تحويلها';
                          if (n < minWithdrawal) return 'أقل مبلغ للسحب ${fmtDa(minWithdrawal)}';
                          if (n > balance) return 'قيمة المال لا يمكن أن تتجاوز ${fmtDa(balance)}';
                          return null;
                        },
                      ),
                      _Field(
                        controller: _address,
                        label: 'العنوان',
                        hint: 'الولاية، البلدية',
                        icon: Icons.location_on_outlined,
                        last: true,
                        validator: (v) => (v ?? '').trim().length < 3 ? 'من فضلك أدخل عنوانك' : null,
                      ),
                    ]),
                    const SizedBox(height: 30),
                    _SubmitButton(busy: _busy, onPressed: canSubmit ? _submit : null),
                    if (balance <= 0) ...[
                      const SizedBox(height: 10),
                      const Text(
                        'لا يوجد رصيد متاح للسحب حاليًا.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontFamily: legacyFont, fontSize: 15, color: Colors.black54),
                      ),
                    ],
                    const SizedBox(height: 20),
                    const _InfoBox('يُخصم المبلغ من رصيدك عند إرسال الطلب، ويُراجع خلال 24 إلى 48 ساعة.'),
                  ]),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _BalanceCard extends StatelessWidget {
  final int balance;
  final bool loading;
  const _BalanceCard({required this.balance, required this.loading});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [violet1, violet1.withValues(alpha: 0.8)],
            begin: AlignmentDirectional.topStart,
            end: AlignmentDirectional.bottomEnd,
          ),
          borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: violet1.withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 4))],
        ),
        child: Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(
                'الرصيد المتاح',
                style: TextStyle(fontFamily: legacyFont, fontSize: 14, color: Colors.white.withValues(alpha: 0.9)),
              ),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  fmtDa(balance),
                  style: const TextStyle(fontFamily: legacyFont, fontSize: 24, fontWeight: FontWeight.bold, color: Colors.white),
                ),
              ),
            ]),
          ),
          const SizedBox(width: 12),
          if (loading)
            const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
          else
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(8)),
              child: const Icon(Icons.account_balance_wallet, color: Colors.white, size: 24),
            ),
        ]),
      );
}

class _FormCard extends StatelessWidget {
  final List<Widget> children;
  const _FormCard({required this.children});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: Colors.grey.withValues(alpha: 0.1), blurRadius: 10, offset: const Offset(0, 2))],
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(color: violet1.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
              child: Icon(Icons.edit_note, color: violet1, size: 20),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'معلومات السحب',
                style: TextStyle(fontFamily: legacyFont, fontWeight: FontWeight.bold, fontSize: 18, color: violet1),
              ),
            ),
          ]),
          const SizedBox(height: 24),
          ...children,
        ]),
      );
}

/// Label above a grey rounded field, as in the old form.
class _Field extends StatelessWidget {
  final TextEditingController controller;
  final String label;
  final String hint;
  final IconData icon;
  final bool digits;
  final bool last;
  final int? maxLength;
  final Widget? suffix;
  final String? Function(String?) validator;
  const _Field({
    required this.controller,
    required this.label,
    required this.hint,
    required this.icon,
    required this.validator,
    this.digits = false,
    this.last = false,
    this.maxLength,
    this.suffix,
  });

  @override
  Widget build(BuildContext context) {
    OutlineInputBorder border(Color c) =>
        OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: c));
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(label, style: TextStyle(fontFamily: legacyFont, fontWeight: FontWeight.w600, fontSize: 16, color: Colors.grey[700])),
        const SizedBox(height: 8),
        TextFormField(
          controller: controller,
          keyboardType: digits ? TextInputType.number : TextInputType.text,
          inputFormatters: digits ? [FilteringTextInputFormatter.digitsOnly] : null,
          textInputAction: last ? TextInputAction.done : TextInputAction.next,
          maxLength: maxLength,
          validator: validator,
          decoration: InputDecoration(
            filled: true,
            fillColor: Colors.grey[50],
            counterText: '',
            prefixIcon: Icon(icon, color: violet1, size: 20),
            suffixIcon: suffix,
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
            hintText: hint,
            hintStyle: TextStyle(fontFamily: legacyFont, color: Colors.grey[400], fontSize: 14),
            border: border(Colors.grey[300]!),
            enabledBorder: border(Colors.grey[300]!),
            focusedBorder: border(violet1),
            errorBorder: border(redpink),
            focusedErrorBorder: border(redpink),
            errorMaxLines: 2,
          ),
        ),
      ]),
    );
  }
}

class _SubmitButton extends StatelessWidget {
  final bool busy;
  final VoidCallback? onPressed;
  const _SubmitButton({required this.busy, required this.onPressed});

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    return Opacity(
      opacity: enabled || busy ? 1 : 0.5,
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: [redpink, redpink.withValues(alpha: 0.8)]),
          borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: redpink.withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 4))],
        ),
        child: TextButton.icon(
          style: TextButton.styleFrom(minimumSize: const Size.fromHeight(60), foregroundColor: Colors.white),
          onPressed: onPressed,
          icon: busy
              ? const SizedBox.square(dimension: 22, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              : const Icon(Icons.send_rounded, color: Colors.white, size: 24), // mirrors itself in RTL, like the old flipped icon
          // TextButton.icon already wraps the label in Flexible, so long text wraps.
          label: const Text(
            'ارسال طلب سحب الأرباح',
            textAlign: TextAlign.center,
            style: TextStyle(fontFamily: legacyFont, fontSize: 18, color: Colors.white, fontWeight: FontWeight.bold),
          ),
        ),
      ),
    );
  }
}

class _InfoBox extends StatelessWidget {
  final String text;
  const _InfoBox(this.text);

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.blue.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.blue.withValues(alpha: 0.2)),
        ),
        child: Row(children: [
          Icon(Icons.info_outline, color: Colors.blue[600], size: 20),
          const SizedBox(width: 12),
          Expanded(child: Text(text, style: TextStyle(fontFamily: legacyFont, fontSize: 14, color: Colors.blue[700]))),
        ]),
      );
}
