import 'package:flutter/material.dart';
import 'package:business_titans/Colors/colors.dart';

class TermsConditionsPage extends StatelessWidget {
  const TermsConditionsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: white,
      appBar: AppBar(
        backgroundColor: white,
        automaticallyImplyLeading: false,
        centerTitle: true,
        actions: [
          IconButton(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.arrow_forward_ios_rounded, color: Colors.black),
          ),
        ],
        title: const Text(
          'الشروط و الأحكام',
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
              _buildSection(
                '1. قبول الشروط',
                'باستخدام تطبيق Business Titans، فإنك توافق على الالتزام بهذه الشروط والأحكام. إذا كنت لا توافق على أي جزء من هذه الشروط، يرجى عدم استخدام التطبيق.',
              ),
              _buildSection(
                '2. وصف الخدمة',
                'يوفر تطبيق Business Titans منصة تعليمية عبر الإنترنت تقدم دورات تدريبية في مجال الأعمال والتجارة. نحن نقدم محتوى تعليمي عالي الجودة من خبراء محترفين.',
              ),
              _buildSection(
                '3. التسجيل والحساب',
                'يجب أن تكون عمرك 18 عاماً أو أكثر لإنشاء حساب. أنت مسؤول عن الحفاظ على سرية معلومات تسجيل الدخول الخاصة بك وعدم مشاركتها مع أي شخص آخر.',
              ),
              _buildSection(
                '4. المحتوى التعليمي',
                'جميع المحتويات التعليمية محمية بحقوق النشر. يحظر نسخ أو توزيع أو إعادة إنتاج أي محتوى دون إذن كتابي مسبق.',
              ),
              _buildSection(
                '5. الدفع والاشتراكات',
                'جميع الأسعار معروضة بالعملة المحلية وتشمل الضرائب المطبقة. المدفوعات غير قابلة للاسترداد إلا في الحالات المحددة في سياسة الاسترداد.',
              ),
              _buildSection(
                '6. سياسة الاسترداد',
                'يمكنك طلب استرداد المال خلال 7 أيام من تاريخ الشراء إذا لم تكن راضياً عن المحتوى. يجب تقديم طلب الاسترداد عبر البريد الإلكتروني.',
              ),
              _buildSection(
                '7. الخصوصية',
                'نحن نحترم خصوصيتك ونلتزم بحماية معلوماتك الشخصية. راجع سياسة الخصوصية الخاصة بنا لمزيد من التفاصيل.',
              ),
              _buildSection(
                '8. الاستخدام المقبول',
                'يجب استخدام التطبيق لأغراض تعليمية مشروعة فقط. يحظر استخدام التطبيق لأي نشاط غير قانوني أو ضار.',
              ),
              _buildSection(
                '9. الملكية الفكرية',
                'جميع المحتويات والعلامات التجارية والشعارات مملوكة لشركة Business Titans أو شركائها. يحظر استخدامها دون إذن.',
              ),
              _buildSection(
                '10. إلغاء الحساب',
                'يمكننا إلغاء حسابك في أي وقت إذا انتهكت هذه الشروط. يمكنك أيضاً إلغاء حسابك في أي وقت من خلال الإعدادات.',
              ),
              _buildSection(
                '11. التحديثات والتغييرات',
                'نحتفظ بالحق في تحديث هذه الشروط في أي وقت. سيتم إشعارك بأي تغييرات جوهرية عبر التطبيق أو البريد الإلكتروني.',
              ),
              _buildSection(
                '12. المسؤولية القانونية',
                'لا نتحمل المسؤولية عن أي أضرار مباشرة أو غير مباشرة ناتجة عن استخدام التطبيق. استخدامك للتطبيق على مسؤوليتك الخاصة.',
              ),
              _buildSection(
                '13. القانون المطبق',
                'تخضع هذه الشروط لقوانين الجمهورية الجزائرية. أي نزاعات ستُحل في المحاكم المختصة في الجزائر.',
              ),
              _buildSection(
                '14. التواصل',
                'لأي استفسارات حول هذه الشروط، يمكنك التواصل معنا عبر البريد الإلكتروني: legal@businesstitans.com',
              ),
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
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: maincolor.withOpacity(0.1),
          borderRadius: BorderRadius.circular(15),
        ),
        child: Column(
          children: [
            Icon(
              Icons.gavel,
              size: 50,
              color: maincolor,
            ),
            const SizedBox(height: 15),
            const Text(
              'الشروط و الأحكام',
              style: TextStyle(
                fontSize: 20,
                fontFamily: 'Beiruti',
                fontWeight: FontWeight.bold,
                color: Colors.black87,
              ),
            ),
            const SizedBox(height: 10),
            const Text(
              'يرجى قراءة هذه الشروط بعناية قبل استخدام التطبيق',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 16,
                fontFamily: 'Beiruti',
                color: Colors.black54,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSection(String title, String content) {
    return Container(
      margin: const EdgeInsets.only(bottom: 25),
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
          const SizedBox(height: 8),
          Text(
            content,
            style: const TextStyle(
              fontSize: 14,
              fontFamily: 'Beiruti',
              color: Colors.black54,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFooter() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.grey[50],
          borderRadius: BorderRadius.circular(15),
          border: Border.all(color: Colors.grey[200]!),
        ),
        child: const Column(
          children: [
            Icon(
              Icons.info_outline,
              size: 30,
              color: Colors.black,
            ),
            SizedBox(height: 10),
            Text(
              'آخر تحديث: جويلية 2025',
              style: TextStyle(
                fontSize: 12,
                fontFamily: 'Beiruti',
                color: Colors.black,
              ),
            ),
            SizedBox(height: 5),
            Text(
              'الإصدار: 2.00',
              style: TextStyle(
                fontSize: 12,
                fontFamily: 'Beiruti',
                color: Colors.black,
              ),
            ),
          ],
        ),
      ),
    );
  }
} 