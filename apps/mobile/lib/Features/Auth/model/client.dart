/// The signed-in member, as returned by `GET /v1/me`.
class Client {
  final String id;
  final String username;
  final String phone;
  final String? email;
  final String status;
  final String rankCode;
  final String rankName;
  final String rankTier;
  final String? sponsorId;
  final String? sponsorName;
  final String? shippingAddress;
  final String? avatarUrl;
  final int balance;
  final DateTime createdAt;
  final Membership course;
  final Membership product;

  const Client({
    required this.id,
    required this.username,
    required this.phone,
    this.email,
    this.status = 'ACTIVE',
    this.rankCode = 'FREE',
    this.rankName = '',
    this.rankTier = 'FREE',
    this.sponsorId,
    this.sponsorName,
    this.shippingAddress,
    this.avatarUrl,
    this.balance = 0,
    required this.createdAt,
    this.course = const Membership(false, null),
    this.product = const Membership(false, null),
  });

  factory Client.empty() => Client(id: '', username: '', phone: '', createdAt: DateTime.fromMillisecondsSinceEpoch(0));

  bool get isEmpty => id.isEmpty;

  /// Active on at least one track (can earn and has a referral code to share).
  bool get isActive => course.active || product.active;

  // Names kept from the old model so the screens read naturally.
  String? get profilePictureUrl => avatarUrl;
  DateTime get creationDate => createdAt;
  String get rank => rankName.isNotEmpty ? rankName : rankCode;
  bool get activation => course.active;
  DateTime? get activationExpires => course.expiresAt;
  bool get activationOfProducts => product.active;
  DateTime? get activationExpiresOfProducts => product.expiresAt;

  factory Client.fromJson(Map<String, dynamic> j) {
    final rank = j['rank'] is Map ? j['rank'] as Map : const {};
    final sponsor = j['sponsor'] is Map ? j['sponsor'] as Map : const {};
    final m = j['memberships'] is Map ? j['memberships'] as Map : const {};
    return Client(
      id: '${j['id'] ?? ''}',
      username: '${j['username'] ?? ''}',
      phone: '${j['phone'] ?? ''}',
      email: _str(j['email']),
      status: '${j['status'] ?? 'ACTIVE'}',
      rankCode: '${j['rankCode'] ?? rank['code'] ?? 'FREE'}',
      rankName: '${rank['name'] ?? ''}',
      rankTier: '${rank['tier'] ?? 'FREE'}',
      sponsorId: _str(j['sponsorId']),
      sponsorName: _str(sponsor['username']),
      shippingAddress: _str(j['shippingAddress']),
      avatarUrl: _str(j['avatarUrl']),
      balance: _int(j['balance']),
      createdAt: DateTime.tryParse('${j['createdAt']}') ?? DateTime.now(),
      course: Membership.fromJson(m['COURSE']),
      product: Membership.fromJson(m['PRODUCT']),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'username': username,
        'phone': phone,
        'email': email,
        'status': status,
        'rankCode': rankCode,
        'rank': {'code': rankCode, 'name': rankName, 'tier': rankTier},
        'sponsorId': sponsorId,
        'sponsor': sponsorId == null ? null : {'id': sponsorId, 'username': sponsorName},
        'shippingAddress': shippingAddress,
        'avatarUrl': avatarUrl,
        'balance': balance,
        'createdAt': createdAt.toIso8601String(),
        'memberships': {'COURSE': course.toJson(), 'PRODUCT': product.toJson()},
      };
}

/// Activation on one track (courses or products), valid until [expiresAt].
class Membership {
  final bool active;
  final DateTime? expiresAt;
  const Membership(this.active, this.expiresAt);

  factory Membership.fromJson(dynamic j) {
    if (j is! Map) return const Membership(false, null);
    final exp = j['expiresAt'] == null ? null : DateTime.tryParse('${j['expiresAt']}');
    return Membership(j['active'] == true && (exp == null || exp.isAfter(DateTime.now())), exp);
  }

  Map<String, dynamic> toJson() => {'active': active, 'expiresAt': expiresAt?.toIso8601String()};
}

/// `GET /v1/me/earnings`
class Earnings {
  final int balance;
  final int totalEarned;
  final int direct;
  final int upline;
  final int courseDirect;
  final int courseUpline;
  final int productDirect;
  final int productUpline;
  final int adjustments;
  final int withdrawn;

  const Earnings({
    this.balance = 0,
    this.totalEarned = 0,
    this.direct = 0,
    this.upline = 0,
    this.courseDirect = 0,
    this.courseUpline = 0,
    this.productDirect = 0,
    this.productUpline = 0,
    this.adjustments = 0,
    this.withdrawn = 0,
  });

  int get courses => courseDirect + courseUpline;
  int get products => productDirect + productUpline;

  factory Earnings.fromJson(Map<String, dynamic> j) {
    final c = j['courses'] is Map ? j['courses'] as Map : const {};
    final p = j['products'] is Map ? j['products'] as Map : const {};
    return Earnings(
      balance: _int(j['balance']),
      totalEarned: _int(j['totalEarned']),
      direct: _int(j['direct']),
      upline: _int(j['upline']),
      courseDirect: _int(c['direct']),
      courseUpline: _int(c['upline']),
      productDirect: _int(p['direct']),
      productUpline: _int(p['upline']),
      adjustments: _int(j['adjustments']),
      withdrawn: _int(j['withdrawn']),
    );
  }
}

/// `GET /v1/me/network/stats`
class NetworkStats {
  final int direct;
  final int total;
  final int active;
  final int depth;
  const NetworkStats({this.direct = 0, this.total = 0, this.active = 0, this.depth = 0});
  factory NetworkStats.fromJson(Map<String, dynamic> j) =>
      NetworkStats(direct: _int(j['direct']), total: _int(j['total']), active: _int(j['active']), depth: _int(j['depth']));
}

/// One member of the downline (`GET /v1/me/network[/:id]`).
class NetworkNode {
  final String id;
  final String username;
  final String rankCode;
  final DateTime createdAt;
  final int directCount;
  final bool courseActive;
  final bool productActive;

  const NetworkNode({
    required this.id,
    required this.username,
    required this.rankCode,
    required this.createdAt,
    required this.directCount,
    required this.courseActive,
    required this.productActive,
  });

  bool get isActive => courseActive || productActive;

  factory NetworkNode.fromJson(Map<String, dynamic> j) => NetworkNode(
        id: '${j['id'] ?? ''}',
        username: '${j['username'] ?? ''}',
        rankCode: '${j['rankCode'] ?? 'FREE'}',
        createdAt: DateTime.tryParse('${j['createdAt']}') ?? DateTime.now(),
        directCount: _int(j['directCount']),
        courseActive: j['courseActive'] == true,
        productActive: j['productActive'] == true,
      );
}

/// `GET /v1/me/withdrawals`
class Withdrawal {
  final String id;
  final int amount;
  final String status;
  final String? rejectReason;
  final DateTime createdAt;
  final String ripMasked;

  const Withdrawal(this.id, this.amount, this.status, this.rejectReason, this.createdAt, this.ripMasked);

  factory Withdrawal.fromJson(Map<String, dynamic> j) => Withdrawal(
        '${j['id']}',
        _int(j['amount']),
        '${j['status'] ?? 'PENDING'}',
        _str(j['rejectReason']),
        DateTime.tryParse('${j['createdAt']}') ?? DateTime.now(),
        '${j['ripNumberMasked'] ?? ''}',
      );
}

/// Arabic names of the built-in ranks (custom ranks bring their own name).
String rankLabel(String code, [String? name]) {
  if (name != null && name.isNotEmpty && name != code) return name;
  return switch (code.toUpperCase()) {
    'FREE' => 'مجاني',
    'BRONZE' => 'برونزي',
    'SILVER' => 'فضي',
    'GOLD' => 'ذهبي',
    _ => code,
  };
}

String? _str(dynamic v) => v == null || '$v'.trim().isEmpty ? null : '$v';

int _int(dynamic v) {
  if (v is num) return v.toInt();
  if (v is String) return int.tryParse(v) ?? 0;
  return 0;
}
