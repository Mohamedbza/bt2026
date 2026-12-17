// ignore_for_file: avoid_print

import 'package:flutter/material.dart';
import 'package:business_titans/Colors/colors.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:flutter/services.dart';

class DeveloperInfoPage extends StatelessWidget {
  const DeveloperInfoPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: AppBar(
        backgroundColor: white,automaticallyImplyLeading: false,
        centerTitle: true,
        actions: [
          IconButton(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.arrow_forward_ios_rounded, color: Colors.black),
          ),
        ],
        title: const Text(
          'عن فريق التطوير',
          style: TextStyle(
            color: Colors.black,
            fontFamily: 'Beiruti',
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        elevation: 0,
      ),
      body: Directionality(
        textDirection: TextDirection.rtl,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20.0),
          child: Column(
            children: [
              _buildHeader(),
              const SizedBox(height: 30),
              _buildAboutSection(),
              const SizedBox(height: 30),
              _buildExpertiseSection(),
              const SizedBox(height: 30),
              _buildContactSection(),
              const SizedBox(height: 30),
              _buildIdeasSection(),
              const SizedBox(height: 30),
              _buildFooter(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(25),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              maincolor.withOpacity(0.1),
              maincolor.withOpacity(0.05),
            ],
          ),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: maincolor.withOpacity(0.2)),
        ),
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(15),
              decoration: BoxDecoration(
                color: maincolor.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.group_outlined,
                size: 60,
                color: maincolor,
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'InnovateCore',
              style: TextStyle(
                fontSize: 28,
                fontFamily: 'Beiruti',
                fontWeight: FontWeight.bold,
                color: Colors.black87,
              ),
            ),
            const SizedBox(height: 5),
            Text(
              'فريق تطوير متخصص',
              style: TextStyle(
                fontSize: 16,
                fontFamily: 'Beiruti',
                color: maincolor,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 10),
            const Text(
              'فريق من المطورين والمهندسين المتخصصين\nفي الذكاء الاصطناعي وأمن المعلومات',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 14,
                fontFamily: 'Beiruti',
                color: Colors.black54,
                height: 1.4,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAboutSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(15),
        border: Border.all(color: Colors.grey[200]!),
        boxShadow: [
          BoxShadow(
            color: Colors.grey[200]!,
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.info_outline,
                color: maincolor,
                size: 24,
              ),
              const SizedBox(width: 10),
              const Text(
                'نبذة عن الفريق',
                style: TextStyle(
                  fontSize: 18,
                  fontFamily: 'Beiruti',
                  fontWeight: FontWeight.bold,
                  color: Colors.black87,
                ),
              ),
            ],
          ),
          const SizedBox(height: 15),
          const Text(
            'InnovateCore هو فريق متخصص من المطورين والمهندسين الموهوبين، نعمل معاً لتطوير حلول تقنية مبتكرة. يتكون فريقنا من:\n\n• مطوري تطبيقات Flutter و Mobile\n• مهندسي الذكاء الاصطناعي والتعلم الآلي\n• خبراء أمن المعلومات والـ Cybersecurity\n• مصممي واجهات المستخدم\n• مطوري تطبيقات الويب\n\nنؤمن بقوة العمل الجماعي وقدرة التكنولوجيا على تحويل الأفكار إلى واقع.',
            style: TextStyle(
              fontSize: 14,
              fontFamily: 'Beiruti',
              color: Colors.black54,
              height: 1.6,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildExpertiseSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            maincolor.withOpacity(0.1),
            maincolor.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(15),
        border: Border.all(color: maincolor.withOpacity(0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.psychology_outlined,
                color: maincolor,
                size: 24,
              ),
              const SizedBox(width: 10),
              const Text(
                'مجالات التخصص',
                style: TextStyle(
                  fontSize: 18,
                  fontFamily: 'Beiruti',
                  fontWeight: FontWeight.bold,
                  color: Colors.black87,
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          _buildExpertiseItem(
            Icons.smartphone_outlined,
            'تطوير التطبيقات',
            'تطبيقات Flutter و React Native و Native Apps',
          ),
          _buildExpertiseItem(
            Icons.psychology,
            'الذكاء الاصطناعي',
            'Machine Learning و Deep Learning و NLP',
          ),
          _buildExpertiseItem(
            Icons.security,
            'أمن المعلومات',
            'Cybersecurity و Penetration Testing و Security Audits',
          ),
          _buildExpertiseItem(
            Icons.web_outlined,
            'تطوير الويب',
            'Full-Stack Development و APIs و Cloud Solutions',
          ),
        ],
      ),
    );
  }

  Widget _buildExpertiseItem(IconData icon, String title, String description) {
    return Container(
      margin: const EdgeInsets.only(bottom: 15),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.grey[200]!),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: maincolor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: maincolor, size: 24),
          ),
          const SizedBox(width: 15),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 16,
                    fontFamily: 'Beiruti',
                    fontWeight: FontWeight.bold,
                    color: Colors.black87,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  description,
                  style: const TextStyle(
                    fontSize: 12,
                    fontFamily: 'Beiruti',
                    color: Colors.black54,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContactSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(15),
        border: Border.all(color: Colors.grey[200]!),
        boxShadow: [
          BoxShadow(
            color: Colors.grey[200]!,
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.contact_phone_outlined,
                color: maincolor,
                size: 24,
              ),
              const SizedBox(width: 10),
              const Text(
                'معلومات التواصل',
                style: TextStyle(
                  fontSize: 18,
                  fontFamily: 'Beiruti',
                  fontWeight: FontWeight.bold,
                  color: Colors.black87,
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Builder(
            builder: (context) => _buildContactItem(
              context,
              Icons.email_outlined,
              'البريد الإلكتروني',
              'mohamed@innovatecore.pro',
              () => _launchEmail(context, 'mohamed@innovatecore.pro'),
            ),
          ),
          Builder(
            builder: (context) => _buildContactItem(
              context,
              Icons.phone_outlined,
              'رقم الهاتف',
              '557017614 213+ ',
              () => _launchPhone(context, '+213557017614'),
            ),
          ),
          Builder(
            builder: (context) => _buildContactItem(
              context,
              Icons.chat_outlined,
              'واتساب',
              '557017614 213+ ',
              () => _launchWhatsApp(context, '+213557017614'),
            ),
          ),
          Builder(
            builder: (context) => _buildContactItem(
              context,
              Icons.link,
              'الموقع الإلكتروني',
              'www.innovatecore.pro',
              () => _launchWebsite(context, 'https://www.innovatecore.pro'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContactItem(BuildContext context, IconData icon, String title, String subtitle, VoidCallback onTap) {
    return Container(
      margin: const EdgeInsets.only(bottom: 15),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.all(15),
          decoration: BoxDecoration(
            color: Colors.grey[50],
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: Colors.grey[200]!),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: maincolor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(icon, color: maincolor, size: 20),
              ),
              const SizedBox(width: 15),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 14,
                        fontFamily: 'Beiruti',
                        fontWeight: FontWeight.w600,
                        color: Colors.black87,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        fontSize: 12,
                        fontFamily: 'Beiruti',
                        color: Colors.black54,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                Icons.arrow_forward_ios,
                size: 16,
                color: Colors.grey[400],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildIdeasSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            maincolor.withOpacity(0.1),
            maincolor.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(15),
        border: Border.all(color: maincolor.withOpacity(0.2)),
      ),
      child: Column(
        children: [
          Icon(
            Icons.lightbulb_outline,
            size: 50,
            color: maincolor,
          ),
          const SizedBox(height: 15),
          const Text(
            'لديك مشروع رائع؟',
            style: TextStyle(
              fontSize: 20,
              fontFamily: 'Beiruti',
              fontWeight: FontWeight.bold,
              color: Colors.black87,
            ),
          ),
          const SizedBox(height: 10),
          const Text(
            'فريق InnovateCore متحمس دائماً لسماع أفكار المشاريع الجديدة! سواء كان تطبيقاً أو نظام ذكاء اصطناعي أو حلول أمنية، نحن هنا لمساعدتك في تحويل فكرتك إلى واقع.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 14,
              fontFamily: 'Beiruti',
              color: Colors.black54,
              height: 1.5,
            ),
          ),
          const SizedBox(height: 20),
          Builder(
            builder: (context) => SizedBox(
              width: double.infinity,
              height: 45,
              child: ElevatedButton.icon(
                onPressed: () => _launchEmail(context, 'mohamed@innovatecore.pro', subject: 'مشروع جديد - طلب عرض سعر'),
                icon: const Icon(Icons.email, size: 20),
                label: const Text(
                  'تواصل مع الفريق',
                  style: TextStyle(
                    fontSize: 14,
                    fontFamily: 'Beiruti',
                    fontWeight: FontWeight.bold,
                  ),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: maincolor,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                  elevation: 0,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFooter() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.grey[50],
        borderRadius: BorderRadius.circular(15),
        border: Border.all(color: Colors.grey[200]!),
      ),
      child: Column(
        children: [
          const Icon(
            Icons.favorite,
            size: 30,
            color: Colors.red,
          ),
          const SizedBox(height: 10),
          const Text(
            'شكراً لك على استخدام التطبيق',
            style: TextStyle(
              fontSize: 16,
              fontFamily: 'Beiruti',
              fontWeight: FontWeight.bold,
              color: Colors.black87,
            ),
          ),
          const SizedBox(height: 5),
          const Text(
            'آمل أن تجد التطبيق مفيداً وملهماً',
            style: TextStyle(
              fontSize: 12,
              fontFamily: 'Beiruti',
              color: Colors.black54,
            ),
          ),
          const SizedBox(height: 15),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                'InnovateCore Team',
                style: TextStyle(
                  fontSize: 12,
                  fontFamily: 'Ubuntu',
                  color: maincolor,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Text(
                'Made with ❤️ by ',
                style: TextStyle(
                  fontSize: 12,
                  fontFamily: 'Ubuntu',
                  color: Colors.grey, 
                  fontWeight: FontWeight.bold,
                ),
              ),
               
            ],
          ),
        ],
      ),
    );
  }

  Future<void> _launchEmail(BuildContext context, String email, {String? subject}) async {
    final Uri emailUri = Uri(
      scheme: 'mailto',
      path: email,
      query: subject != null ? 'subject=$subject' : null,
    );
    
    try {
      if (await canLaunchUrl(emailUri)) {
        await launchUrl(emailUri);
      } else {
        // Fallback: copy email to clipboard
        await Clipboard.setData(ClipboardData(text: email));
        // You might want to show a snackbar here to inform the user
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(' $email :لقد تم نسخ الايمايل الى الحافظة',style: const TextStyle(fontFamily: 'Beiruti',fontWeight: FontWeight.bold,fontSize: 16),)),
        );
      }
    } catch (e) {
      print('Error launching email: $e');
      // Fallback: copy email to clipboard
      await Clipboard.setData(ClipboardData(text: email));
    }
  }

  Future<void> _launchPhone(BuildContext context, String phone) async {
    final Uri phoneUri = Uri(scheme: 'tel', path: phone);
    
    try {
      if (await canLaunchUrl(phoneUri)) {
        await launchUrl(phoneUri);
      } else {
        print('Phone app not found for: $phone');
      }
    } catch (e) {
      print('Error launching phone: $e');
    }
  }

  Future<void> _launchWhatsApp(BuildContext context, String phone) async {
    final Uri whatsappUri = Uri.parse('https://wa.me/$phone');
    
    try {
      if (await canLaunchUrl(whatsappUri)) {
        await launchUrl(whatsappUri);
      } else {
        // Fallback: try to open WhatsApp with different URL format
        final Uri fallbackUri = Uri.parse('whatsapp://send?phone=$phone');
        if (await canLaunchUrl(fallbackUri)) {
          await launchUrl(fallbackUri);
        } else {
          print('WhatsApp not found for: $phone');
        }
      }
    } catch (e) {
      print('Error launching WhatsApp: $e');
    }
  }

  Future<void> _launchWebsite(BuildContext context, String url) async {
    final Uri websiteUri = Uri.parse(url);
    
    try {
      if (await canLaunchUrl(websiteUri)) {
        await launchUrl(websiteUri, mode: LaunchMode.externalApplication);
      } else {
        print('Browser not found for: $url');
      }
    } catch (e) {
      print('Error launching website: $e');
    }
  }
} 