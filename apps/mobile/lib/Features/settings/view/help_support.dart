import 'package:flutter/material.dart';
import 'package:business_titans/Colors/colors.dart';

class HelpSupportPage extends StatelessWidget {
  const HelpSupportPage({super.key});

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
          'الدعم و المساعدة',
          style: TextStyle(
            color: Colors.black,
            fontFamily: 'Beiruti',
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20.0),
        child: Directionality(
        textDirection: TextDirection.rtl,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildHeader(),
              const SizedBox(height: 30),
              _buildFAQSection(),
              const SizedBox(height: 30),
              _buildContactSection(),
              const SizedBox(height: 30),
              _buildFeaturesSection(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: maincolor.withOpacity(0.1),
          borderRadius: BorderRadius.circular(15),
        ),
        child: Column(
          children: [
            Icon(
              Icons.support_agent,
              size: 50,
              color: maincolor,
            ),
            const SizedBox(height: 15),
            const Text(
              'كيف يمكننا مساعدتك؟',
              style: TextStyle(
                fontSize: 20,
                fontFamily: 'Beiruti',
                fontWeight: FontWeight.bold,
                color: Colors.black87,
              ),
            ),
            const SizedBox(height: 10),
            const Text(
              'نحن هنا لمساعدتك في أي استفسار أو مشكلة تواجهها',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 14,
                fontFamily: 'Beiruti',
                color: Colors.black54,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFAQSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'الأسئلة الشائعة',
          style: TextStyle(
            fontSize: 18,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 15),
        _buildFAQItem(
          'كيف يمكنني التسجيل في التطبيق؟',
          'يمكنك التسجيل بسهولة عبر إدخال بريدك الإلكتروني وكلمة مرور قوية، أو التسجيل عبر حساب Google.',
        ),
        _buildFAQItem(
          'كيف يمكنني شراء دورة تدريبية؟',
          'تصفح الدورات المتاحة، اختر الدورة المناسبة لك، ثم اضغط على زر الشراء واتبع خطوات الدفع.',
        ),
        _buildFAQItem(
          'كيف يمكنني الوصول للمحتوى المشترى؟',
          'بعد الشراء، ستجد جميع المحتويات في قسم "مكتبتي" حيث يمكنك الوصول للفيديوهات والمواد التعليمية.',
        ), 
      ],
    );
  }

  Widget _buildFAQItem(String question, String answer) {
    return Container(
      margin: const EdgeInsets.only(bottom: 15),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: Colors.grey[50],
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.grey[200]!),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            question,
            style: const TextStyle(
              fontSize: 14,
              fontFamily: 'Beiruti',
              fontWeight: FontWeight.w600,
              color: Colors.black87,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            answer,
            style: const TextStyle(
              fontSize: 13,
              fontFamily: 'Beiruti',
              color: Colors.black54,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContactSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'تواصل معنا',
          style: TextStyle(
            fontSize: 18,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 15),
        _buildContactItem(
          Icons.email_outlined,
          'البريد الإلكتروني',
          'mohamed@innovatecore.pro',
          () {},
        ),
        _buildContactItem(
          Icons.phone_outlined,
          'الهاتف',
          '+213 123 456 789',
          () {},
        ),
        _buildContactItem(
          Icons.chat_outlined,
          'الدردشة المباشرة',
          'متاحة من 8 صباحاً إلى 8 مساءً',
          () {},
        ),
      ],
    );
  }

  Widget _buildContactItem(IconData icon, String title, String subtitle, VoidCallback onTap) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: maincolor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(icon, color: maincolor, size: 20),
        ),
        title: Text(
          title,
          style: const TextStyle(
            fontSize: 14,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.w600,
            color: Colors.black87,
          ),
        ),
        subtitle: Text(
          subtitle,
          style: const TextStyle(
            fontSize: 12,
            fontFamily: 'Beiruti',
            color: Colors.black54,
          ),
        ),
        onTap: onTap,
        trailing: const Icon(Icons.arrow_forward_ios, size: 16, color: Colors.grey),
      ),
    );
  }

  Widget _buildFeaturesSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'ميزات التطبيق',
          style: TextStyle(
            fontSize: 18,
            fontFamily: 'Beiruti',
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 15),
        _buildFeatureItem(
          'دورات تدريبية عالية الجودة',
          'احصل على دورات تدريبية في مجال الأعمال والتجارة من خبراء محترفين',
          Icons.school_outlined,
        ),
        _buildFeatureItem(
          'مكتبة شخصية',
          'احتفظ بجميع المحتويات المشتراة في مكان واحد للوصول السريع',
          Icons.library_books_outlined,
        ),
        _buildFeatureItem(
          'تعلم في أي وقت',
          'ادرس في الوقت المناسب لك مع إمكانية التحميل للاستخدام دون إنترنت',
          Icons.access_time_outlined,
        ),
        _buildFeatureItem(
          'شهادة إتمام',
          'احصل على شهادة معتمدة عند إتمام أي دورة تدريبية',
          Icons.verified_outlined,
        ),
      ],
    );
  }

  Widget _buildFeatureItem(String title, String description, IconData icon) {
    return Container(
      margin: const EdgeInsets.only(bottom: 15),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.grey[200]!),
        boxShadow: [
          BoxShadow(
            color: Colors.grey[200]!,
            blurRadius: 5,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: maincolor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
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
                    fontSize: 14,
                    fontFamily: 'Beiruti',
                    fontWeight: FontWeight.w600,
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
                    height: 1.3,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
} 