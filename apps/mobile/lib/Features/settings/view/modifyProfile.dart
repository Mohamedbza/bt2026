import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/common/legacy_ui/auth_legacy.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/services/api.dart';
import 'package:business_titans/services/auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

class ModifyProfile extends StatefulWidget {
  const ModifyProfile({super.key});

  @override
  State<ModifyProfile> createState() => _ModifyProfileState();
}

class _ModifyProfileState extends State<ModifyProfile> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _username;
  late final TextEditingController _phone;
  late final TextEditingController _email;
  late final TextEditingController _address;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final c = context.read<ClientProvider>().client;
    _username = TextEditingController(text: c.username);
    _phone = TextEditingController(text: c.phone);
    _email = TextEditingController(text: c.email ?? '');
    _address = TextEditingController(text: c.shippingAddress ?? '');
  }

  @override
  void dispose() {
    for (final c in [_username, _phone, _email, _address]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    FocusScope.of(context).unfocus();
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final provider = context.read<ClientProvider>();
    final current = provider.client;

    final emailChanged = _email.text.trim().toLowerCase() != (current.email ?? '');
    String? password;
    if (emailChanged) {
      password = await _askPassword();
      if (password == null || !mounted) return;
    }

    setState(() => _busy = true);
    try {
      final updated = await AuthService.updateProfile(
        username: _username.text.trim() != current.username ? _username.text : null,
        email: emailChanged ? _email.text : null,
        shippingAddress: _address.text.trim() != (current.shippingAddress ?? '') ? _address.text : null,
        currentPassword: password,
      );
      provider.applyUpdatedClient(updated);
      if (!mounted) return;
      legacySnack(context, 'تم حفظ التغييرات');
      Navigator.pop(context);
    } catch (e) {
      if (mounted) legacySnack(context, ApiException.from(e).message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Password check before changing the email (recovery codes are sent there).
  Future<String?> _askPassword() {
    final c = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: white,
        title: Text('تأكيد كلمة المرور', style: legacyText(size: 20)),
        content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('رموز استرجاع الحساب تُرسل إلى بريدك، لذلك نطلب كلمة المرور قبل تغييره.',
              style: legacyText(size: 15, weight: FontWeight.normal)),
          const SizedBox(height: 12),
          TextField(
            controller: c,
            obscureText: true,
            autofocus: true,
            textDirection: TextDirection.ltr,
            decoration: const InputDecoration(labelText: 'كلمة المرور الحالية'),
            onSubmitted: (v) => Navigator.pop(ctx, v.isEmpty ? null : v),
          ),
        ])),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('إلغاء', style: legacyText(weight: FontWeight.normal, color: Colors.grey)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, c.text.isEmpty ? null : c.text),
            child: Text('تأكيد', style: legacyText(color: redpink)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: legacyAppBar(context, 'تعديل الملف الشخصي'),
      body: Form(
        key: _formKey,
        child: LegacyFormBody(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 24),
          children: [
            const _Label('تغيير الاسم الشخصي'),
            TextFormField(
              controller: _username,
              textInputAction: TextInputAction.next,
              inputFormatters: [LengthLimitingTextInputFormatter(30)],
              style: const TextStyle(fontFamily: 'Ubuntu'),
              decoration: legacyPillDecoration(hint: 'اسم المستخدم', radius: 5, prefixIcon: const Icon(Icons.person)),
              validator: (v) => (v ?? '').trim().length < 3 ? 'اسم المستخدم 3 أحرف على الأقل' : null,
            ),
            const _Label('رقم الهاتف'),
            TextFormField(
              controller: _phone,
              readOnly: true,
              textDirection: TextDirection.ltr,
              style: const TextStyle(fontFamily: 'Ubuntu', color: Colors.black54),
              decoration: legacyPillDecoration(
                hint: '',
                radius: 5,
                prefixIcon: const Icon(Icons.phone),
                helperText: 'رقم الهاتف هو معرّف حسابك. لتغييره تواصل مع الدعم.',
              ),
            ),
            const _Label('تغيير البريد الالكتروني'),
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
              textDirection: TextDirection.ltr,
              style: const TextStyle(fontFamily: 'Ubuntu'),
              decoration: legacyPillDecoration(hint: 'البريد الإلكتروني', radius: 5, prefixIcon: const Icon(Icons.email)),
              validator: (v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]{2,}$').hasMatch((v ?? '').trim())
                  ? null
                  : 'أدخل بريدًا إلكترونيًا صحيحًا',
            ),
            const _Label('اضافة أو تغيير عنوان المنزل'),
            TextFormField(
              controller: _address,
              minLines: 1,
              maxLines: 4,
              style: const TextStyle(fontFamily: 'Ubuntu'),
              decoration: legacyPillDecoration(
                hint: 'لم يتم اضافة عنوان المنزل بعد',
                radius: 5,
                prefixIcon: const Icon(Icons.local_shipping_rounded),
                helperText: 'نستعمل هذا العنوان لتوصيل طلبات المتجر.',
              ),
            ),
            const Spacer(),
            const SizedBox(height: 28),
            Material(
              elevation: 10,
              shadowColor: redpink.withValues(alpha: 0.5),
              borderRadius: BorderRadius.circular(10),
              child: LegacyButton(label: 'حفظ التغييرات', color: redpink, radius: 10, busy: _busy, onPressed: _save),
            ),
            const SizedBox(height: 10),
          ],
        ),
      ),
    );
  }
}

class _Label extends StatelessWidget {
  final String text;
  const _Label(this.text);

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 14, bottom: 8),
        child: Text(text, style: legacyText(size: 18)),
      );
}
