export interface StoreFaqItem {
  q: string;
  a: string;
  qEn?: string;
  aEn?: string;
  qFr?: string;
  aFr?: string;
}

export const DEFAULT_STORE_FAQS: StoreFaqItem[] = [
  {
    q: 'هل الدفع في الموقع آمن؟',
    a: 'نعم، الدفع آمن 100%. نستخدم بوابة Chargily الرسمية لتشفير ومعالجة جميع عمليات الدفع بالبطاقة الذهبية وبطاقة CIB وفق معايير الأمان المصرفية العالمية، كما ندعم الدفع الآمن عبر Binance Pay و RedotPay.',
    qEn: 'Is paying on the website secure?',
    aEn: 'Yes, 100% secure. We integrate the official Chargily payment gateway for Edahabia and CIB cards, compliant with global banking encryption standards. We also support Binance Pay and RedotPay.',
    qFr: 'Le paiement sur le site est-il sécurisé ?',
    aFr: 'Oui, absolument. Nous utilisons la passerelle officielle Chargily pour les cartes Edahabia et CIB avec cryptage bancaire aux normes internationales. Nous acceptons également Binance Pay et RedotPay.',
  },
  {
    q: 'كيف أستلم طلبي بعد الدفع؟',
    a: 'بمجرد تأكيد الدفع بنجاح، يظهر زر التحميل أو كود التفعيل فوراً في شاشة التأكيد، كما يتم حفظه في صفحة "حسابي"، وتصلك رسالة إلكترونية آلية تحتوي على كامل بيانات التفعيل وفاتورة الشراء.',
    qEn: 'How do I receive my product after payment?',
    aEn: 'As soon as your payment is verified, your download button or activation key appears immediately on the confirmation page and is permanently stored under "My Account". A copy is also sent to your email.',
    qFr: 'Comment recevoir ma commande après paiement ?',
    aFr: 'Dès la confirmation du paiement, votre lien ou code d’activation apparaît immédiatement sur l’écran de confirmation et reste archivé dans « Mon compte ».',
  },
  {
    q: 'ماذا أفعل إذا واجهت مشكلة في التحميل أو التفعيل؟',
    a: 'لا تقلق! روابط التفعيل وملفاتك تبقى محفوظة دائماً في حسابك. بإمكانك أيضاً التواصل مباشرة مع فريق الدعم الفني عبر تلغرام وتزويدنا برقم طلبك وسيقوم الفريق بمساعدتك وحل المشكلة فوراً.',
    qEn: 'What should I do if I encounter an issue with activation?',
    aEn: 'No worries! Your order keys and download files remain safely stored in your account. You can also reach our customer support directly via Telegram with your Order ID for immediate resolution.',
    qFr: 'Que faire si je rencontre un problème lors de l’activation ?',
    aFr: 'Ne vous inquiétez pas ! Vos clés et fichiers restent toujours accessibles dans votre compte. Vous pouvez également contacter notre support client via Telegram avec votre numéro de commande.',
  },
  {
    q: 'هل يمكنني استرجاع أموالي بعد الشراء؟',
    a: 'نظراً للطبيعة الفورية للمنتجات الرقمية والأكواد، لا يمكن استرجاع المبالغ بعد استلام الكود أو التحميل، ولكن في حال وجود عطل فني مثبت في الكود أو الملف ولم نتمكن من حله، فإننا نضمن لك استبدال المنتج أو استرجاع أموالك بالكامل.',
    qEn: 'Can I request a refund?',
    aEn: 'Because digital products and license keys are delivered instantly, purchases are generally non-refundable once delivered. However, if a key or file is defective and cannot be resolved, we guarantee a replacement or a full refund.',
    qFr: 'Puis-je demander un remboursement après achat ?',
    aFr: 'En raison de la livraison immédiate des produits numériques, les achats ne sont pas remboursables une fois livrés. Toutefois, en cas de défaut technique avéré non résolu, nous garantissons un remplacement ou un remboursement complet.',
  },
  {
    q: 'ما هي الألعاب والاشتراكات المتاحة للشحن؟',
    a: 'نوفر شحن لمعظم الألعاب الشهيرة مثل فري فاير (Free Fire)، ببجي موبايل (PUBG)، روبلوكس (Roblox)، بالإضافة لاشتراكات الترفيه، أدوات التصميم، البرمجيات، والبطاقات الرقمية المتنوعة.',
    qEn: 'What games and subscriptions are supported?',
    aEn: 'We offer top-up services for popular games like Free Fire, PUBG Mobile, and Roblox, as well as digital streaming subscriptions, creative tools, software licenses, and gift cards.',
    qFr: 'Quels jeux et abonnements sont disponibles ?',
    aFr: 'Nous proposons des recharges pour Free Fire, PUBG Mobile et Roblox, ainsi que des abonnements streaming, outils de création et licences logicielles.',
  },
  {
    q: 'هل أحتاج لإنشاء حساب للشراء من المتجر؟',
    a: 'يمكنك إتمام الطلب كزائر باستخدام بريدك الإلكتروني فقط لتلقي الكود، ولكننا نوصي بإنشاء حساب أو تسجيل الدخول بـ Google بنقرة واحدة لتتمكن من مراجعة كل طلباتك وفواتيرك في أي وقت.',
    qEn: 'Do I need an account to place an order?',
    aEn: 'You can complete a checkout as a guest simply using your email to receive your keys. However, signing up or logging in with Google is recommended to easily track all your previous purchases in one dashboard.',
    qFr: 'Dois-je créer un compte pour commander ?',
    aFr: 'Vous pouvez commander en tant qu’invité avec votre e-mail, mais nous recommandons de vous connecter avec Google en un clic pour suivre facilement toutes vos commandes.',
  },
];
