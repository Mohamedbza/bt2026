import 'package:business_titans/Colors/colors.dart';
import 'package:business_titans/Features/Auth/model/client.dart';
import 'package:business_titans/Features/notifications.dart';
import 'package:business_titans/Features/profile/view/widgets/common_widgets.dart';
import 'package:business_titans/Features/profile/view/widgets/profilepic.dart';
import 'package:business_titans/Features/settings/view/settings.dart';
import 'package:business_titans/Features/withdrawal.dart';
import 'package:business_titans/common/checkout_sheet.dart';
import 'package:business_titans/common/legacy_ui/profile_widgets.dart';
import 'package:business_titans/common/navbarfreelancer.dart';
import 'package:business_titans/common/ui.dart';
import 'package:business_titans/providers/client_provider.dart';
import 'package:business_titans/resources/color_manager.dart';
import 'package:business_titans/services/orders.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shimmer/shimmer.dart';

const _rankAssets = {'Bronze': 'assets/bronze.png', 'Silver': 'assets/silver.png', 'Gold': 'assets/gold.png'};
const _toolbar = ['العمل', 'الشبكة الشخصية', 'نشاطاتي'];

/// Old slide-from-the-side transition used by the profile buttons.
Route<T> _slide<T>(Widget page) => PageRouteBuilder<T>(
      pageBuilder: (_, __, ___) => page,
      transitionDuration: const Duration(milliseconds: 300),
      transitionsBuilder: (_, animation, __, child) => SlideTransition(
        position: animation.drive(Tween(begin: const Offset(1, 0), end: Offset.zero).chain(CurveTween(curve: Curves.easeInOut))),
        child: child,
      ),
    );

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => context.read<ClientProvider>().refreshUserData(force: true));
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ClientProvider>();
    final client = provider.client;
    // Only the first load shows the skeleton; refreshes keep the content on screen.
    final firstLoad = provider.isLoading && client.isEmpty;
    final tabExtent = MediaQuery.textScalerOf(context).scale(20) + 36;

    return DefaultTabController(
      length: _toolbar.length,
      child: Scaffold(
        backgroundColor: ColorManager.white,
        bottomNavigationBar: customBottomNavigationBar(context, 0),
        body: SafeArea(
          bottom: false,
          child: ProfileMaxWidth(
            child: NestedScrollView(
              headerSliverBuilder: (context, _) => [
                SliverToBoxAdapter(child: firstLoad ? const _HeaderSkeleton() : _Header(client: client)),
                SliverPersistentHeader(pinned: true, delegate: _ToolbarDelegate(tabExtent)),
              ],
              body: firstLoad
                  ? const _ContentSkeleton()
                  : TabBarView(children: [
                      _Page(onRefresh: () => provider.refreshUserData(force: true), child: _WorkPage(client: client)),
                      _Page(onRefresh: () => provider.refreshUserData(force: true), child: _NetworkPage(client: client)),
                      const Padding(padding: EdgeInsets.symmetric(horizontal: 20, vertical: 10), child: Notifications()),
                    ]),
            ),
          ),
        ),
      ),
    );
  }
}

class _Page extends StatelessWidget {
  final Future<void> Function() onRefresh;
  final Widget child;
  const _Page({required this.onRefresh, required this.child});

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: onRefresh,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 16, 16, 40), children: [child]),
      );
}

// ───────────────────────── header ─────────────────────────

class _Header extends StatelessWidget {
  final Client client;
  const _Header({required this.client});

  @override
  Widget build(BuildContext context) {
    final pic = client.profilePictureUrl ?? '';
    final ImageProvider image =
        pic.startsWith('http') ? CachedNetworkImageProvider(pic) as ImageProvider : const AssetImage('assets/account.png');
    final badge = _rankAssets[_rankKey(client.rankTier)] ?? 'assets/app_icon.png';
    // 120 on phones, smaller on short screens (landscape / split screen).
    final avatar = (MediaQuery.sizeOf(context).height * 0.16).clamp(72.0, 120.0);

    return Stack(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(48, 20, 48, 4),
        child: Column(children: [
          LegacyAvatar(
            size: avatar,
            image: image,
            onTap: () => showDialog(context: context, builder: (_) => const Dialog(child: ProfilePictureUploadDialog())),
          ),
          const SizedBox(height: 5),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            Flexible(
              child: Text(
                client.username,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: Colors.black, fontSize: 14, fontFamily: 'Ubuntu'),
              ),
            ),
            const SizedBox(width: 10),
            CircleAvatar(radius: 15, backgroundColor: Colors.white, backgroundImage: AssetImage(badge)),
          ]),
          Text(
            client.phone,
            textDirection: TextDirection.ltr,
            maxLines: 1,
            style: TextStyle(
              color: ColorManager.homebuttonsbackground,
              fontSize: 12,
              fontFamily: 'Spectral',
              fontWeight: FontWeight.bold,
            ),
          ),
        ]),
      ),
      PositionedDirectional(
        start: 0,
        top: 0,
        child: IconButton(
          tooltip: 'الإعدادات',
          onPressed: () => Navigator.push(context, _slide(const SettingsScreen())),
          icon: const Icon(Icons.settings, size: 30),
        ),
      ),
    ]);
  }
}

/// The old text toolbar (العمل / الشبكة الشخصية / نشاطاتي), pinned while scrolling.
class _ToolbarDelegate extends SliverPersistentHeaderDelegate {
  final double extent;
  const _ToolbarDelegate(this.extent);
  @override
  double get minExtent => extent;
  @override
  double get maxExtent => extent;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    final controller = DefaultTabController.of(context);
    return ColoredBox(
      color: ColorManager.white,
      child: AnimatedBuilder(
        animation: controller,
        builder: (context, _) => Row(children: [
          for (var i = 0; i < _toolbar.length; i++)
            Expanded(
              child: InkWell(
                onTap: () => controller.animateTo(i),
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 6),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        _toolbar[i],
                        maxLines: 1,
                        style: TextStyle(
                          fontSize: 16,
                          fontFamily: legacyFont,
                          fontWeight: FontWeight.bold,
                          color: controller.index == i ? maincolor : Colors.black45,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ]),
      ),
    );
  }

  @override
  bool shouldRebuild(covariant _ToolbarDelegate oldDelegate) => oldDelegate.extent != extent;
}

// ───────────────────────── work page ─────────────────────────

class _WorkPage extends StatelessWidget {
  final Client client;
  const _WorkPage({required this.client});

  @override
  Widget build(BuildContext context) {
    final p = context.watch<ClientProvider>();
    final e = p.earnings;
    final stats = p.networkStats;
    final label = ColorManager.homebuttonsbackground;

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _RankCard(client: client),
      const SizedBox(height: 14),
      _MembershipCards(client: client),
      const SizedBox(height: 20),
      // network / total earnings table
      LegacyShadowCard(
        padding: EdgeInsets.zero,
        shadow: label.withValues(alpha: 0.2),
        child: Table(
          border: TableBorder.all(color: Colors.grey.withValues(alpha: 0.3)),
          children: [
            TableRow(
              decoration: BoxDecoration(color: Colors.grey.shade100),
              children: const [_Cell('الشبكة', header: true), _Cell('اجمالي الأرباح', header: true)],
            ),
            TableRow(children: [
              _Cell('${stats.direct} شخص', color: Colors.blue),
              _Cell(fmtDa(e.totalEarned), color: greenN),
            ]),
          ],
        ),
      ),
      const SizedBox(height: 20),
      // financial summary
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
        decoration: BoxDecoration(color: greenN, borderRadius: const BorderRadius.vertical(top: Radius.circular(10))),
        child: const Text(
          'الملخص المالي',
          textAlign: TextAlign.center,
          style: TextStyle(fontFamily: legacyFont, color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
        ),
      ),
      Container(
        decoration: BoxDecoration(
          border: Border.all(color: Colors.grey.withValues(alpha: 0.3)),
          borderRadius: const BorderRadius.vertical(bottom: Radius.circular(10)),
        ),
        padding: const EdgeInsets.all(6),
        child: LayoutBuilder(builder: (context, c) {
          final tiles = [
            _SummaryTile('الرصيد القابل للسحب', fmtDa(client.balance), greenN),
            _SummaryTile('مجموع الأرباح', fmtDa(e.totalEarned), greenN),
            _SummaryTile('قيمة الأموال المسحوبة', fmtDa(e.withdrawn), redpink),
            if (e.adjustments != 0) _SummaryTile('تسويات ورصيد سابق', fmtDa(e.adjustments), Colors.blue),
          ];
          // Every tile visible: 2 per row on phones, 3 when there is room.
          final perRow = c.maxWidth >= 460 ? 3 : 2;
          final w = (c.maxWidth - 8.0 * (perRow - 1)) / perRow;
          return Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (var i = 0; i < tiles.length; i++)
                SizedBox(
                  // a lone last tile takes the whole row instead of leaving a hole
                  width: (i == tiles.length - 1 && tiles.length % perRow == 1) ? c.maxWidth : w,
                  child: tiles[i],
                ),
            ],
          );
        }),
      ),
      const SizedBox(height: 20),
      _EarningsTabs(
        products: [('الأرباح المباشرة', e.productDirect), ('الأرباح غير المباشرة', e.productUpline)],
        courses: [('الأرباح المباشرة', e.courseDirect), ('الأرباح غير المباشرة', e.courseUpline)],
      ),
      const SizedBox(height: 20),
      // withdraw
      Container(
        constraints: const BoxConstraints(minHeight: 60),
        decoration: BoxDecoration(
          color: ColorManager.error,
          borderRadius: BorderRadius.circular(10),
          boxShadow: [BoxShadow(color: label.withValues(alpha: 0.3), blurRadius: 10, spreadRadius: 2)],
        ),
        child: TextButton.icon(
          style: TextButton.styleFrom(minimumSize: const Size.fromHeight(60)),
          onPressed: () => Navigator.push(context, _slide(const WithdrawalRequest())),
          icon: const Icon(Icons.attach_money_rounded, color: Colors.white),
          label: const Text(
            'سحب الأرباح',
            style: TextStyle(fontFamily: legacyFont, fontSize: 18, color: Colors.white, fontWeight: FontWeight.bold),
          ),
        ),
      ),
    ]);
  }
}

class _Cell extends StatelessWidget {
  final String text;
  final bool header;
  final Color? color;
  const _Cell(this.text, {this.header = false, this.color});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.all(8),
        child: Text(
          text,
          textAlign: TextAlign.center,
          style: TextStyle(
            color: header ? Colors.grey : color,
            fontFamily: legacyFont,
            fontWeight: FontWeight.bold,
            fontSize: header ? 20 : 16,
          ),
        ),
      );
}

class _SummaryTile extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  const _SummaryTile(this.label, this.value, this.color);

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          boxShadow: [BoxShadow(color: Colors.grey.withValues(alpha: 0.2), spreadRadius: 1, blurRadius: 6)],
        ),
        child: Column(children: [
          Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(color: Colors.grey[600], fontFamily: legacyFont, fontSize: 15, fontWeight: FontWeight.bold, height: 1.3),
          ),
          const SizedBox(height: 8),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(value, style: TextStyle(color: color, fontFamily: 'Ubuntu', fontSize: 18, fontWeight: FontWeight.bold)),
          ),
        ]),
      );
}

/// Old purple "المنتجات / الدورات التعليمية" tabs. The list sizes to its
/// content instead of the old fixed 300px TabBarView.
class _EarningsTabs extends StatefulWidget {
  final List<(String, int)> products;
  final List<(String, int)> courses;
  const _EarningsTabs({required this.products, required this.courses});

  @override
  State<_EarningsTabs> createState() => _EarningsTabsState();
}

class _EarningsTabsState extends State<_EarningsTabs> with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 2, vsync: this)..addListener(_onTab);

  void _onTab() {
    if (!_tabs.indexIsChanging) setState(() {});
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final rows = _tabs.index == 0 ? widget.products : widget.courses;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Container(
        decoration: BoxDecoration(color: maincolor, borderRadius: BorderRadius.circular(10)),
        child: TabBar(
          controller: _tabs,
          indicatorColor: Colors.white,
          dividerColor: Colors.transparent,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          labelStyle: const TextStyle(fontFamily: legacyFont, fontSize: 16, fontWeight: FontWeight.bold),
          tabs: const [
            Tab(child: FittedBox(fit: BoxFit.scaleDown, child: Text('المنتجات'))),
            Tab(child: FittedBox(fit: BoxFit.scaleDown, child: Text('الدورات التعليمية'))),
          ],
        ),
      ),
      Container(
        margin: const EdgeInsets.only(top: 10),
        decoration: BoxDecoration(
          border: Border.all(color: Colors.grey.withValues(alpha: 0.3)),
          borderRadius: BorderRadius.circular(10),
        ),
        child: AnimatedSize(
          duration: const Duration(milliseconds: 200),
          child: Column(children: [
            for (var i = 0; i < rows.length; i++) ...[
              if (i > 0) const Divider(height: 1),
              ListTile(
                title: Text(rows[i].$1, style: const TextStyle(fontFamily: legacyFont, fontWeight: FontWeight.bold)),
                trailing: Text(
                  fmtDa(rows[i].$2),
                  style: TextStyle(color: greenN, fontFamily: legacyFont, fontWeight: FontWeight.bold, fontSize: 18),
                ),
              ),
            ],
          ]),
        ),
      ),
    ]);
  }
}

/// Top of the work tab: rank, member-since date.
class _RankCard extends StatelessWidget {
  final Client client;
  const _RankCard({required this.client});

  @override
  Widget build(BuildContext context) {
    final badge = _rankAssets[_rankKey(client.rankTier)] ?? 'assets/app_icon.png';
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: LinearGradient(
          colors: [maincolor, violet1],
          begin: AlignmentDirectional.topStart,
          end: AlignmentDirectional.bottomEnd,
        ),
        boxShadow: [BoxShadow(color: maincolor.withValues(alpha: 0.3), blurRadius: 14, offset: const Offset(0, 6))],
      ),
      child: Row(children: [
        Container(
          width: 64,
          height: 64,
          padding: const EdgeInsets.all(6),
          decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
          child: Image.asset(badge, fit: BoxFit.contain),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('رتبتك', style: TextStyle(fontFamily: legacyFont, color: Colors.white70, fontSize: 14)),
            Text(
              rankLabel(client.rankCode, client.rankName),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontFamily: legacyFont, color: Colors.white, fontSize: 26, fontWeight: FontWeight.bold, height: 1.25),
            ),
            const SizedBox(height: 4),
            Row(children: [
              const Icon(Icons.event_available_rounded, color: Colors.white70, size: 16),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  'عضو منذ ${legacyDate(client.creationDate)}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontFamily: legacyFont, color: Colors.white, fontSize: 14),
                ),
              ),
            ]),
          ]),
        ),
      ]),
    );
  }
}

/// The two subscriptions side by side (stacked on very narrow screens).
class _MembershipCards extends StatelessWidget {
  final Client client;
  const _MembershipCards({required this.client});

  @override
  Widget build(BuildContext context) {
    final products = _MembershipCard(
      title: 'اشتراك المنتجات',
      icon: Icons.shopping_bag_rounded,
      track: 'PRODUCT',
      active: client.activationOfProducts,
      expires: client.activationExpiresOfProducts,
    );
    final courses = _MembershipCard(
      title: 'اشتراك الدورات',
      icon: Icons.school_rounded,
      track: 'COURSE',
      active: client.activation,
      expires: client.activationExpires,
    );
    return LayoutBuilder(builder: (context, c) {
      final textScale = MediaQuery.textScalerOf(context).scale(1);
      if (c.maxWidth / textScale < 330) {
        return Column(children: [products.stacked(), const SizedBox(height: 12), courses.stacked()]);
      }
      return IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(child: products),
          const SizedBox(width: 12),
          Expanded(child: courses),
        ]),
      );
    });
  }
}

class _MembershipCard extends StatelessWidget {
  final String title;
  final IconData icon;
  final String track; // COURSE | PRODUCT
  final bool active;
  final DateTime? expires;
  /// Side by side the cards share a height and the button sits at the bottom;
  /// stacked (unbounded height) there is nothing to fill.
  final bool fill;
  const _MembershipCard({
    required this.title,
    required this.icon,
    required this.track,
    required this.active,
    required this.expires,
    this.fill = true,
  });

  _MembershipCard stacked() =>
      _MembershipCard(title: title, icon: icon, track: track, active: active, expires: expires, fill: false);

  int? get _daysLeft => expires == null ? null : expires!.difference(DateTime.now()).inDays.clamp(0, 100000);

  /// Renewal opens 30 days before the end (same rule as the server), or any time once expired.
  bool get _canRenew => !active || (_daysLeft != null && _daysLeft! <= 30);

  Future<void> _renew(BuildContext context) async {
    final sent = await showCheckoutSheet(context, title: active ? 'تجديد $title' : 'تفعيل $title', items: [OrderItem.renewal(track)]);
    if (sent && context.mounted) {
      await showOrderSentDialog(context, what: active ? 'تجديد الاشتراك، ويُضاف عام كامل بعد نهاية الاشتراك الحالي' : 'تفعيل الاشتراك');
    }
  }

  @override
  Widget build(BuildContext context) {
    final days = _daysLeft;
    final ending = active && days != null && days <= 30;
    final status = !active ? 'غير مفعل' : (ending ? 'ينتهي قريباً' : 'مفعل');
    final color = !active ? redpink : (ending ? orange : greenN);
    final progress = (active && days != null) ? (days / 365).clamp(0.0, 1.0) : 0.0;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.35)),
        boxShadow: [BoxShadow(color: Colors.grey.withValues(alpha: 0.18), blurRadius: 10, offset: const Offset(0, 3))],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(color: maincolor.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(10)),
            child: Icon(icon, color: maincolor, size: 20),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              title,
              maxLines: 2,
              style: const TextStyle(fontFamily: legacyFont, fontSize: 15, fontWeight: FontWeight.bold, height: 1.2),
            ),
          ),
        ]),
        const SizedBox(height: 10),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
            decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(20)),
            child: Text(status, style: TextStyle(fontFamily: legacyFont, color: color, fontWeight: FontWeight.bold, fontSize: 13)),
          ),
        ),
        const SizedBox(height: 10),
        if (active && expires != null) ...[
          Text('ينتهي في ${legacyDate(expires)}',
              style: TextStyle(fontFamily: legacyFont, color: Colors.grey[700], fontSize: 13, fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 6,
              color: color,
              backgroundColor: color.withValues(alpha: 0.15),
            ),
          ),
          const SizedBox(height: 4),
          Text('متبقي $days يوم', style: TextStyle(fontFamily: legacyFont, color: Colors.grey[600], fontSize: 12)),
        ] else
          Text(
            'فعّل الاشتراك لتربح من مشتريات شبكتك.',
            style: TextStyle(fontFamily: legacyFont, color: Colors.grey[600], fontSize: 13, height: 1.3),
          ),
        if (_canRenew) ...[
          if (fill) const Spacer(),
          const SizedBox(height: 10),
          SizedBox(
            height: 38,
            child: FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: active ? maincolor : greenN,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                padding: EdgeInsets.zero,
              ),
              onPressed: () => _renew(context),
              child: Text(active ? 'تجديد' : 'تفعيل',
                  style: const TextStyle(fontFamily: legacyFont, fontWeight: FontWeight.bold, fontSize: 15)),
            ),
          ),
        ],
      ]),
    );
  }
}

// ───────────────────────── network page ─────────────────────────

class _NetworkPage extends StatelessWidget {
  final Client client;
  const _NetworkPage({required this.client});

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        PersonalId(client: client),
        const SizedBox(height: 20),
        const LegacyShadowCard(child: ClientChildren()),
        const SizedBox(height: 20),
        const LegacyShadowCard(child: ClientChildrenInfos()),
      ]);
}

// ───────────────────────── skeleton ─────────────────────────

class _Shimmer extends StatelessWidget {
  final double? width;
  final double height;
  final BoxShape shape;
  const _Shimmer({this.width, required this.height, this.shape = BoxShape.rectangle});

  @override
  Widget build(BuildContext context) => Shimmer.fromColors(
        baseColor: Colors.grey[300]!,
        highlightColor: Colors.grey[100]!,
        child: Container(
          width: width,
          height: height,
          decoration: BoxDecoration(
            color: Colors.white,
            shape: shape,
            borderRadius: shape == BoxShape.circle ? null : BorderRadius.circular(5),
          ),
        ),
      );
}

class _HeaderSkeleton extends StatelessWidget {
  const _HeaderSkeleton();

  @override
  Widget build(BuildContext context) {
    final avatar = (MediaQuery.sizeOf(context).height * 0.16).clamp(72.0, 120.0);
    return Padding(
      padding: const EdgeInsets.fromLTRB(48, 20, 48, 4),
      child: Column(children: [
        _Shimmer(width: avatar, height: avatar, shape: BoxShape.circle),
        const SizedBox(height: 8),
        const _Shimmer(width: 100, height: 14),
        const SizedBox(height: 6),
        const _Shimmer(width: 100, height: 12),
      ]),
    );
  }
}

class _ContentSkeleton extends StatelessWidget {
  const _ContentSkeleton();

  @override
  Widget build(BuildContext context) => ListView(
        padding: const EdgeInsets.fromLTRB(15, 20, 15, 20),
        children: const [
          _Shimmer(height: 180),
          SizedBox(height: 20),
          _Shimmer(height: 80),
          SizedBox(height: 20),
          _Shimmer(height: 140),
        ],
      );
}

/// 'GOLD' → 'Gold' (keys of the rank badge assets).
String _rankKey(String tier) => tier.isEmpty ? '' : tier[0].toUpperCase() + tier.substring(1).toLowerCase();
