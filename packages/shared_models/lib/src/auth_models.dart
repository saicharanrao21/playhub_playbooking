class OrganizationMembership {
  final String id;
  final String organizationId;
  final String organizationName;
  final String status;
  final String kycStatus;
  final List<String> roles;
  final List<String> permissions;

  const OrganizationMembership({
    required this.id,
    required this.organizationId,
    required this.organizationName,
    required this.status,
    required this.kycStatus,
    this.roles = const [],
    this.permissions = const [],
  });

  factory OrganizationMembership.fromJson(Map<String, dynamic> json) {
    final org = (json['organization'] as Map<String, dynamic>?) ?? const {};
    final rawRoles = (json['roles'] as List<dynamic>?) ?? const [];
    final roleNames = <String>[];
    final perms = <String>{};

    for (final r in rawRoles) {
      if (r is Map<String, dynamic>) {
        if (r['name'] != null) roleNames.add(r['name'].toString());
        final rawPerms = (r['permissions'] as List<dynamic>?) ?? const [];
        for (final p in rawPerms) {
          if (p is Map<String, dynamic>) {
            perms.add('${p['action']}:${p['resource']}');
          }
        }
      } else if (r != null) {
        roleNames.add(r.toString());
      }
    }

    return OrganizationMembership(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organizationId'] ?? org['id'] ?? '').toString(),
      organizationName: (org['name'] ?? json['organizationName'] ?? 'Partner Org').toString(),
      status: (json['status'] ?? 'ACTIVE').toString(),
      kycStatus: (org['kycStatus'] ?? 'DRAFT').toString(),
      roles: roleNames,
      permissions: perms.toList(),
    );
  }
}

class AuthUser {
  final String id;
  final String email;
  final String fullName;
  final String? phoneNumber;
  final String? avatarUrl;
  final String? preferredCityId;
  final String status;
  final bool isEmailVerified;
  final bool isPhoneVerified;
  final bool isPlatformAdmin;
  final String? platformRole;
  final List<OrganizationMembership> memberships;

  const AuthUser({
    required this.id,
    required this.email,
    required this.fullName,
    this.phoneNumber,
    this.avatarUrl,
    this.preferredCityId,
    this.status = 'ACTIVE',
    this.isEmailVerified = false,
    this.isPhoneVerified = false,
    this.isPlatformAdmin = false,
    this.platformRole,
    this.memberships = const [],
  });

  bool get hasPartnerAccess => memberships.any((m) => m.status == 'ACTIVE');

  OrganizationMembership? get primaryOrganization =>
      memberships.isNotEmpty ? memberships.first : null;

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    final rawMemberships = (json['memberships'] as List<dynamic>?) ?? const [];
    return AuthUser(
      id: (json['id'] ?? json['userId'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      fullName: (json['fullName'] ?? json['name'] ?? 'PlayHub Member').toString(),
      phoneNumber: json['phoneNumber']?.toString(),
      avatarUrl: json['avatarUrl']?.toString(),
      preferredCityId: json['preferredCityId']?.toString(),
      status: (json['status'] ?? 'ACTIVE').toString(),
      isEmailVerified: json['isEmailVerified'] == true,
      isPhoneVerified: json['isPhoneVerified'] == true,
      isPlatformAdmin: json['isPlatformAdmin'] == true,
      platformRole: json['platformRole']?.toString(),
      memberships: rawMemberships
          .whereType<Map<String, dynamic>>()
          .map(OrganizationMembership.fromJson)
          .toList(),
    );
  }
}

class AuthTokens {
  final String accessToken;
  final String refreshToken;

  const AuthTokens({required this.accessToken, required this.refreshToken});

  factory AuthTokens.fromJson(Map<String, dynamic> json) {
    return AuthTokens(
      accessToken: (json['accessToken'] ?? '').toString(),
      refreshToken: (json['refreshToken'] ?? '').toString(),
    );
  }
}

class SessionInfo {
  final String id;
  final String? userAgent;
  final String? ipAddress;
  final bool isCurrent;
  final DateTime? expiresAt;
  final DateTime? createdAt;

  const SessionInfo({
    required this.id,
    this.userAgent,
    this.ipAddress,
    this.isCurrent = false,
    this.expiresAt,
    this.createdAt,
  });

  factory SessionInfo.fromJson(Map<String, dynamic> json) {
    return SessionInfo(
      id: (json['id'] ?? '').toString(),
      userAgent: json['userAgent']?.toString(),
      ipAddress: json['ipAddress']?.toString(),
      isCurrent: json['isCurrent'] == true,
      expiresAt: json['expiresAt'] != null ? DateTime.tryParse(json['expiresAt'].toString()) : null,
      createdAt: json['createdAt'] != null ? DateTime.tryParse(json['createdAt'].toString()) : null,
    );
  }
}
