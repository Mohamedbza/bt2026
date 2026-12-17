import 'dart:math' as math;

import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/course/model/course.dart';
import 'package:business_titans/Features/library/view/purshases.dart';
import 'package:business_titans/common/checkout_sheet.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/providers/client_purshases.dart';
import 'package:business_titans/services/orders.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

/// Course details: the original design (photo header with title overlay, price card,
/// details card, expandable "subscription" / "payment" sections, big green button),
/// on top of the v1 API: server-priced checkout sheet, owned / pending states.
class CourseInfo extends StatefulWidget {
  final Course course;
  const CourseInfo({super.key, required this.course});

  @override
  State<CourseInfo> createState() => _CourseInfoState();
}

class _CourseInfoState extends State<CourseInfo> {
  /// Set after this session sent an order, so the button can't send another.
  bool _requested = false;

  Course get c => widget.course;

  @override
  void initState() {
    super.initState();
    // approvals happen in the dashboard: refresh so "owned"/"pending" are up to date
    WidgetsBinding.instance.addPostFrameCallback((_) => context.read<CoursePurchaseProvider>().fetchCoursePurchases());
  }

  Future<void> _buy() async {
    if (!context.read<ClientProvider>().isSignedIn) {
      showMessage(context, 'سجّل الدخول لشراء الدورة', error: true);
      return;
    }
    final sent = await showCheckoutSheet(context, title: 'شراء الدورة', items: [OrderItem.course(c.id)]);
    if (!sent || !mounted) return;
    setState(() => _requested = true);
    context.read<CoursePurchaseProvider>().markPending(c.id);
    await showOrderSentDialog(context, what: 'شراء الدورة، وستظهر في مكتبتك بعد التأكيد');
  }

  @override
  Widget build(BuildContext context) {
    final client = context.watch<ClientProvider>().client;
    final library = context.watch<CoursePurchaseProvider>();
    final owned = library.owns(c.id);
    final pending = _requested || library.isPending(c.id);
    final fee = Fees.courseFee(client);
    final size = MediaQuery.sizeOf(context);
    // Old design used a fixed 300 px photo; keep it on phones, shrink on short/landscape screens.
    final headerHeight = math.min(300.0, math.max(200.0, size.height * 0.38));

    return Scaffold(
      backgroundColor: white,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720), // tablets: keep the phone layout readable
            child: CustomScrollView(slivers: [
              SliverToBoxAdapter(child: _Header(course: c, height: headerHeight)),
              SliverToBoxAdapter(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  _PriceCard(price: c.price, fee: fee, owned: owned),
                  _DetailsCard(course: c),
                  const SizedBox(height: 16),
                  _Sections(fee: fee, active: client.course.active),
                  const SizedBox(height: 24),
                  _BuyButton(owned: owned, pending: pending, onBuy: _buy),
                  const SizedBox(height: 20),
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  final Course course;
  final double height;
  const _Header({required this.course, required this.height});

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(color: Colors.grey[300]);
    return SizedBox(
      height: height,
      child: Stack(fit: StackFit.expand, children: [
        Hero(
          tag: 'course-${course.id}',
          child: course.urlPicture.startsWith('http')
              ? CachedNetworkImage(
                  imageUrl: course.urlPicture,
                  fit: BoxFit.cover,
                  placeholder: (_, __) => Container(color: Colors.grey[300], child: const Center(child: CircularProgressIndicator())),
                  errorWidget: (_, __, ___) =>
                      Container(color: Colors.grey[300], child: const Center(child: Icon(Icons.broken_image, size: 56, color: Colors.grey))),
                )
              : placeholder,
        ),
        // Gradient for the buttons and the title.
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Colors.black.withValues(alpha: 0.6), Colors.transparent, Colors.transparent, Colors.black.withValues(alpha: 0.3)],
              stops: const [0.0, 0.3, 0.7, 1.0],
            ),
          ),
        ),
        PositionedDirectional(
          top: 8,
          start: 16,
          child: Container(
            decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.5), borderRadius: BorderRadius.circular(25)),
            child: IconButton(
              tooltip: 'رجوع',
              icon: const Icon(Icons.arrow_back_rounded, color: Colors.white, size: 22),
              onPressed: () => Navigator.maybePop(context),
            ),
          ),
        ),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          child: Container(
            padding: const EdgeInsets.fromLTRB(20, 28, 20, 20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Colors.transparent, Colors.black.withValues(alpha: 0.8)],
              ),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
              Text(
                course.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, fontFamily: 'Beiruti', color: Colors.white, height: 1.2),
              ),
              const SizedBox(height: 8),
              Row(children: [
                if (course.rating > 0) ...[
                  Icon(Icons.star_rounded, color: orange, size: 20),
                  const SizedBox(width: 4),
                  Text(course.rating.toStringAsFixed(1),
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, fontFamily: 'Ubuntu', color: Colors.white)),
                  const SizedBox(width: 16),
                ],
                if (course.author.isNotEmpty) ...[
                  const Icon(Icons.person_outline, color: Colors.white70, size: 20),
                  const SizedBox(width: 4),
                  Flexible(
                    child: Text(
                      course.author,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 16, fontFamily: 'Ubuntu', fontWeight: FontWeight.bold, color: Colors.white70),
                    ),
                  ),
                ],
              ]),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _PriceCard extends StatelessWidget {
  final int price;
  final int fee;
  final bool owned;
  const _PriceCard({required this.price, required this.fee, required this.owned});

  @override
  Widget build(BuildContext context) {
    final badge = owned ? 'في مكتبتك' : (fee > 0 ? 'اشتراك + دورة' : 'دورة');
    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: greenN.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: greenN.withValues(alpha: 0.3)),
      ),
      child: Row(children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('سعر الدورة', style: TextStyle(fontSize: 14, fontFamily: 'Beiruti', color: Colors.grey)),
            const SizedBox(height: 4),
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: AlignmentDirectional.centerStart,
              child: Text(
                fmtDa(owned ? price : price + fee),
                style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, fontFamily: 'Beiruti', color: greenN),
              ),
            ),
            if (!owned && fee > 0)
              Text(
                'يشمل اشتراك الدورات ${fmtDa(fee)}',
                style: const TextStyle(fontSize: 13, fontFamily: 'Beiruti', color: Colors.grey),
              ),
          ]),
        ),
        const SizedBox(width: 12),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(color: greenN, borderRadius: BorderRadius.circular(20)),
          child: Text(badge, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, fontFamily: 'Beiruti', color: Colors.white)),
        ),
      ]),
    );
  }
}

BoxDecoration _cardDecoration() => BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      boxShadow: [BoxShadow(color: Colors.grey.withValues(alpha: 0.1), spreadRadius: 1, blurRadius: 10, offset: const Offset(0, 2))],
    );

Widget _iconBadge(IconData icon, Color color) => Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
      child: Icon(icon, color: color, size: 20),
    );

class _DetailsCard extends StatelessWidget {
  final Course course;
  const _DetailsCard({required this.course});

  @override
  Widget build(BuildContext context) {
    final facts = <Widget>[
      if (course.episodesNumber > 0) _Fact(icon: Icons.play_circle_outline_rounded, text: '${course.episodesNumber} حلقة'),
      if (course.totalHours > 0) _Fact(icon: Icons.schedule_rounded, text: '${course.totalHours} ساعة'),
      if (course.category.isNotEmpty) _Fact(icon: Icons.category_outlined, text: course.category),
    ];
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(20),
      decoration: _cardDecoration(),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          _iconBadge(Icons.description, maincolor),
          const SizedBox(width: 12),
          const Expanded(
            child: Text('تفاصيل الدورة', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, fontFamily: 'Beiruti')),
          ),
        ]),
        if (facts.isNotEmpty) ...[
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: facts),
        ],
        if (course.description.trim().isNotEmpty) ...[
          const SizedBox(height: 16),
          Text(course.description, style: const TextStyle(fontSize: 16, fontFamily: 'Beiruti', height: 1.5, color: Colors.grey)),
        ],
      ]),
    );
  }
}

class _Fact extends StatelessWidget {
  final IconData icon;
  final String text;
  const _Fact({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(color: maincolor.withValues(alpha: 0.06), borderRadius: BorderRadius.circular(20)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 16, color: maincolor),
          const SizedBox(width: 5),
          Flexible(
            child: Text(text,
                maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: 'Beiruti', fontWeight: FontWeight.w600, fontSize: 14)),
          ),
        ]),
      );
}

class _Sections extends StatelessWidget {
  final int fee;
  final bool active;
  const _Sections({required this.fee, required this.active});

  @override
  Widget build(BuildContext context) {
    final subscription = fee > 0
        ? 'أول دورة تتضمن اشتراك الدورات (${fmtDa(fee)}) صالح لسنة، ويُدفع تلقائيًا مع شراء الدورة. يمنحك الاشتراك عمولات على مشتريات شبكتك.'
        : (active ? 'اشتراك الدورات مفعّل في حسابك، لا تدفع إلا سعر الدورة.' : 'يتم دفع اشتراك الدورات التدريبية تلقائيا لدى شراء الدورة');
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      decoration: _cardDecoration(),
      clipBehavior: Clip.antiAlias,
      child: Column(children: [
        ExpansionTile(
          shape: const Border(),
          leading: _iconBadge(Icons.card_membership, orange),
          title: const Text('حقوق الاشتراك', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, fontFamily: 'Beiruti')),
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: _NoteTile(icon: Icons.info_outline, color: orange, text: subscription),
            ),
          ],
        ),
        const Divider(height: 1),
        ExpansionTile(
          shape: const Border(),
          leading: _iconBadge(Icons.payment, greenN),
          title: const Text('طريقة الدفع', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, fontFamily: 'Beiruti')),
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(children: [
                _NoteTile(icon: Icons.credit_card, color: greenN, text: 'بريدي موب', strong: true),
                const SizedBox(height: 12),
                _NoteTile(icon: Icons.account_balance, color: greenN, text: 'بالحساب الجاري CCP', strong: true),
                const SizedBox(height: 12),
                _NoteTile(icon: Icons.receipt_long_outlined, color: greenN, text: 'بعد الدفع أرفق صورة الوصل، وتظهر الدورة في مكتبتك بعد التأكيد.'),
              ]),
            ),
          ],
        ),
      ]),
    );
  }
}

class _NoteTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String text;
  final bool strong;
  const _NoteTile({required this.icon, required this.color, required this.text, this.strong = false});

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.05),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withValues(alpha: 0.2)),
        ),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, color: color, size: 24),
          const SizedBox(width: 12),
          // Expanded: the old design overflowed here on long texts / small phones.
          Expanded(
            child: Text(
              text,
              style: TextStyle(fontFamily: 'Beiruti', fontSize: strong ? 16 : 14, fontWeight: FontWeight.w500, height: 1.4),
            ),
          ),
        ]),
      );
}

class _BuyButton extends StatelessWidget {
  final bool owned;
  final bool pending;
  final VoidCallback onBuy;
  const _BuyButton({required this.owned, required this.pending, required this.onBuy});

  @override
  Widget build(BuildContext context) {
    final label = owned ? 'شاهد الدورة في مكتبتي' : (pending ? 'الطلب قيد المراجعة' : 'الشراء الآن');
    final icon = owned ? Icons.play_circle_outline_rounded : (pending ? Icons.hourglass_top_rounded : Icons.shopping_bag_outlined);
    return Padding(
      padding: const EdgeInsets.all(16),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 56), // grows with large text instead of clipping
        child: ElevatedButton(
          style: ElevatedButton.styleFrom(
            backgroundColor: greenN,
            disabledBackgroundColor: greenN.withValues(alpha: 0.45),
            foregroundColor: Colors.white,
            disabledForegroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            elevation: 4,
            shadowColor: greenN.withValues(alpha: 0.3),
          ),
          onPressed: owned
              ? () => Navigator.push(context, MaterialPageRoute(builder: (_) => const Library()))
              : (pending ? null : onBuy),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            Icon(icon, color: Colors.white, size: 24),
            const SizedBox(width: 12),
            Flexible(
              child: Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white, fontFamily: 'Beiruti'),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}
