"""Messages d'erreur de l'API dans la langue du site (français, arabe, anglais).

Le code écrit ses messages en français : c'est la langue de travail du projet. Au moment de
répondre, le gestionnaire d'erreurs (app/main.py) lit la langue choisie par la personne
(cookie « eterna-langue », posé par l'interface) et traduit le message s'il est connu.
L'original reste dans `detail_fr` : l'interface s'en sert pour reconnaître un cas précis,
quelle que soit la langue affichée.

Un message absent de ce dictionnaire part tel quel, en français : rien ne casse. Les messages
purement techniques (outil manquant sur le serveur, réponse brute d'un service tiers) ne sont
pas traduits : ils servent à l'équipe, pas aux utilisateurs.
"""

from __future__ import annotations

import re
from typing import Any

LANGUES = ("fr", "ar", "en")
NOM_COOKIE_LANGUE = "eterna-langue"

# Message français → traductions. Les clés sont recopiées du code, à l'identique
# (tests/test_traductions.py vérifie que chacune existe bien dans app/).
MESSAGES: dict[str, dict[str, str]] = {
    # --- Comptes et sessions ---
    "Non authentifié": {"en": "You are not signed in.", "ar": "لم تسجّل الدخول."},
    "Session invalide ou expirée": {
        "en": "Your session is invalid or has expired.",
        "ar": "جلستك غير صالحة أو منتهية.",
    },
    "Utilisateur introuvable": {"en": "User not found.", "ar": "المستخدم غير موجود."},
    "Accès interdit pour votre profil": {
        "en": "Access denied for your profile.",
        "ar": "الوصول ممنوع لملفك الشخصي.",
    },
    "Identifiants incorrects": {
        "en": "Incorrect email or password.",
        "ar": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    },
    "Cette adresse email est déjà enregistrée": {
        "en": "This email address is already registered.",
        "ar": "عنوان البريد الإلكتروني هذا مسجَّل مسبقًا.",
    },
    "Réservé aux comptes de l'équipe Eterna.": {
        "en": "Reserved for Eterna team accounts.",
        "ar": "مخصص لحسابات فريق Eterna.",
    },
    "Ce lien a expiré : recommencez avec « Continuer avec Google ».": {
        "en": 'This link has expired: start again with "Continue with Google".',
        "ar": "انتهت صلاحية هذا الرابط: ابدأ من جديد بـ «المتابعة باستخدام Google».",
    },
    "Ce lien n'est plus valable. Demandez-en un nouveau : il dure 30 minutes.": {
        "en": "This link is no longer valid. Ask for a new one: it lasts 30 minutes.",
        "ar": "لم يعد هذا الرابط صالحًا. اطلب رابطًا جديدًا: مدته 30 دقيقة.",
    },
    "Le mot de passe actuel est incorrect.": {
        "en": "The current password is incorrect.",
        "ar": "كلمة المرور الحالية غير صحيحة.",
    },
    "Le nouveau mot de passe doit être différent de l'actuel.": {
        "en": "The new password must be different from the current one.",
        "ar": "يجب أن تختلف كلمة المرور الجديدة عن الحالية.",
    },
    "Un compte de l'équipe Eterna se supprime par un autre membre.": {
        "en": "An Eterna team account is deleted by another member.",
        "ar": "يحذف حسابَ فريق Eterna عضوٌ آخر من الفريق.",
    },
    "Retirez d'abord vos archives (Paramètres, « Retirer toutes mes archives ») : les personnes qui ont acheté une licence doivent être prévenues.": {
        "en": 'First remove your archives (Settings, "Remove all my archives"): people who bought a licence must be informed.',
        "ar": "اسحب أرشيفاتك أولًا (الإعدادات، «سحب كل أرشيفاتي»): يجب إبلاغ من اشتروا ترخيصًا.",
    },
    "Vous devez accepter les conditions d'utilisation": {
        "en": "You must accept the terms of use.",
        "ar": "يجب أن توافق على شروط الاستخدام.",
    },
    "L'organisation est obligatoire pour un compte archiveur": {
        "en": "The organisation is required for an archive holder account.",
        "ar": "المؤسسة إلزامية لحساب صاحب أرشيف.",
    },
    "Le numéro de téléphone est obligatoire pour un compte archiveur": {
        "en": "The phone number is required for an archive holder account.",
        "ar": "رقم الهاتف إلزامي لحساب صاحب أرشيف.",
    },
    "L'archiveur doit garantir détenir les droits de ses archives": {
        "en": "The archive holder must confirm that they hold the rights to their archives.",
        "ar": "يجب أن يضمن صاحب الأرشيف أنه يملك حقوق أرشيفاته.",
    },
    # --- Code de l'équipe et signature ---
    "Code expiré ou absent : demandez un nouveau code.": {
        "en": "Code expired or missing: ask for a new code.",
        "ar": "الرمز منتهي الصلاحية أو غير موجود: اطلب رمزًا جديدًا.",
    },
    "Trop d'essais : demandez un nouveau code.": {
        "en": "Too many attempts: ask for a new code.",
        "ar": "محاولات كثيرة جدًا: اطلب رمزًا جديدًا.",
    },
    "L'envoi du code n'est pas configuré (SMTP) : contactez l'équipe Eterna.": {
        "en": "Sending the code is not set up (SMTP): contact the Eterna team.",
        "ar": "إرسال الرمز غير مُعَدّ (SMTP): تواصل مع فريق Eterna.",
    },
    "L'envoi d'e-mails n'est pas configuré.": {
        "en": "Sending emails is not set up.",
        "ar": "إرسال البريد الإلكتروني غير مُعَدّ.",
    },
    "Code incorrect.": {"en": "Incorrect code.", "ar": "الرمز غير صحيح."},
    "Votre compte doit être vérifié par l'équipe Eterna avant votre première publication. Vos archives restent prêtes : vous pourrez signer ensuite.": {
        "en": "Your account must be verified by the Eterna team before your first publication. Your archives stay ready: you will be able to sign afterwards.",
        "ar": "يجب أن يتحقق فريق Eterna من حسابك قبل أول نشر. تبقى أرشيفاتك جاهزة: ستتمكن من التوقيع بعد ذلك.",
    },
    "Toutes les étapes doivent être validées avant de signer.": {
        "en": "All steps must be approved before signing.",
        "ar": "يجب اعتماد كل المراحل قبل التوقيع.",
    },
    "Cochez « Je certifie l'exactitude de ces informations ».": {
        "en": 'Tick "I certify that this information is accurate".',
        "ar": "ضع علامة على «أشهد بصحة هذه المعلومات».",
    },
    "Écrivez votre nom complet.": {
        "en": "Write your full name.",
        "ar": "اكتب اسمك الكامل.",
    },
    "Aucun moyen d'obtenir ces séquences : fixez un prix, ou autorisez la licence éducation gratuite.": {
        "en": "There is no way to obtain these clips: set a price, or allow the free education licence.",
        "ar": "لا توجد طريقة للحصول على هذه المقاطع: حدّد سعرًا، أو اسمح بترخيص التعليم المجاني.",
    },
    # --- Archives, dépôt et préparation ---
    "Archive introuvable": {"en": "Archive not found.", "ar": "الأرشيف غير موجود."},
    "Vous devez accepter les conditions de dépôt.": {
        "en": "You must accept the deposit terms.",
        "ar": "يجب أن توافق على شروط الإيداع.",
    },
    "Trop de formulaires d'accord (20 au plus).": {
        "en": "Too many consent forms (20 at most).",
        "ar": "استمارات موافقة كثيرة جدًا (20 كحد أقصى).",
    },
    "Un formulaire d'accord dépasse 10 Mo.": {
        "en": "A consent form is larger than 10 MB.",
        "ar": "إحدى استمارات الموافقة تتجاوز 10 ميغابايت.",
    },
    "L'archive est enregistrée, mais sa préparation n'a pas pu démarrer.": {
        "en": "The archive is saved, but its preparation could not start.",
        "ar": "حُفظ الأرشيف، لكن تعذّر بدء تحضيره.",
    },
    "Les options de l'IA sont illisibles.": {
        "en": "The AI options can't be read.",
        "ar": "تعذّرت قراءة خيارات الذكاء الاصطناعي.",
    },
    "Cette archive n'est plus en préparation.": {
        "en": "This archive is no longer being prepared.",
        "ar": "لم يعد هذا الأرشيف قيد التحضير.",
    },
    "Aucune étape n'a échoué : la préparation suit son cours.": {
        "en": "No step has failed: the preparation is continuing.",
        "ar": "لم تفشل أي مرحلة: يستمر التحضير.",
    },
    "La file de préparation est indisponible. Réessayez dans un instant.": {
        "en": "The preparation queue is unavailable. Try again in a moment.",
        "ar": "طابور التحضير غير متاح. حاول مجددًا بعد قليل.",
    },
    "Cette archive n'a pas encore été signée.": {
        "en": "This archive hasn't been signed yet.",
        "ar": "لم يُوقَّع هذا الأرشيف بعد.",
    },
    "Le fichier est vide.": {"en": "The file is empty.", "ar": "الملف فارغ."},
    "Ce fichier n'est ni une vidéo ni un enregistrement audio lisible.": {
        "en": "This file is neither a readable video nor a readable audio recording.",
        "ar": "هذا الملف ليس فيديو ولا تسجيلًا صوتيًا قابلًا للقراءة.",
    },
    "Ce fichier ne contient ni image ni son.": {
        "en": "This file contains neither image nor sound.",
        "ar": "لا يحتوي هذا الملف على صورة ولا صوت.",
    },
    "La durée de ce fichier est illisible.": {
        "en": "This file's length can't be read.",
        "ar": "تعذّرت قراءة مدة هذا الملف.",
    },
    "Le type du fichier ne correspond pas à son extension.": {
        "en": "The file type doesn't match its extension.",
        "ar": "نوع الملف لا يطابق امتداده.",
    },
    # --- Vérification par l'archiveur ---
    "Séquence introuvable": {"en": "Clip not found.", "ar": "المقطع غير موجود."},
    "Choisissez deux séquences voisines de cette archive.": {
        "en": "Choose two neighbouring clips from this archive.",
        "ar": "اختر مقطعين متجاورين من هذا الأرشيف.",
    },
    "Le point de coupe doit être à l'intérieur de la séquence.": {
        "en": "The cut point must be inside the clip.",
        "ar": "يجب أن تكون نقطة القطع داخل المقطع.",
    },
    # --- Archiveur : paramètres et document ---
    "Saisissez un RIB de 20 chiffres ou un IBAN tunisien (TN suivi de 22 chiffres).": {
        "en": "Enter a 20-digit RIB or a Tunisian IBAN (TN followed by 22 digits).",
        "ar": "أدخل RIB من 20 رقمًا أو IBAN تونسيًا (TN متبوعًا بـ 22 رقمًا).",
    },
    "Le mot de passe est incorrect : il est demandé pour changer de compte bancaire. Inscrit avec Google ? Choisissez-en un avec « Mot de passe oublié ».": {
        "en": 'The password is incorrect: it is required to change bank account. Signed up with Google? Choose one with "Forgot password".',
        "ar": "كلمة المرور غير صحيحة: وهي مطلوبة لتغيير الحساب البنكي. سجّلت باستخدام Google؟ اختر كلمة مرور عبر «نسيت كلمة المرور».",
    },
    "Le mot de passe est incorrect.": {
        "en": "The password is incorrect.",
        "ar": "كلمة المرور غير صحيحة.",
    },
    "Envoyez un PDF, un JPEG ou un PNG.": {
        "en": "Send a PDF, a JPEG or a PNG.",
        "ar": "أرسل ملف PDF أو JPEG أو PNG.",
    },
    "Le document dépasse 10 Mo.": {
        "en": "The document is larger than 10 MB.",
        "ar": "تتجاوز الوثيقة 10 ميغابايت.",
    },
    "Le document est vide.": {"en": "The document is empty.", "ar": "الوثيقة فارغة."},
    # --- Recherche et séquences ---
    "La recherche est vide.": {"en": "The search is empty.", "ar": "البحث فارغ."},
    "L'année de début est après l'année de fin.": {
        "en": "The start year is after the end year.",
        "ar": "سنة البداية بعد سنة النهاية.",
    },
    "Cette séquence n'est pas disponible.": {
        "en": "This clip isn't available.",
        "ar": "هذا المقطع غير متاح.",
    },
    "Cette séquence est introuvable.": {
        "en": "This clip can't be found.",
        "ar": "هذا المقطع غير موجود.",
    },
    "Séquence introuvable ou non publiée.": {
        "en": "Clip not found or not published.",
        "ar": "المقطع غير موجود أو غير منشور.",
    },
    # --- Fiches culturelles ---
    "Cette fiche culturelle n'existe pas.": {
        "en": "This cultural sheet doesn't exist.",
        "ar": "هذه البطاقة الثقافية غير موجودة.",
    },
    "Seule une fiche prête peut être validée.": {
        "en": "Only a ready sheet can be approved.",
        "ar": "لا يمكن اعتماد إلا بطاقة جاهزة.",
    },
    "Cette fiche est déjà validée.": {
        "en": "This sheet is already approved.",
        "ar": "هذه البطاقة معتمدة مسبقًا.",
    },
    "Repère inconnu dans cette fiche.": {
        "en": "Unknown reference point in this sheet.",
        "ar": "معلَم غير معروف في هذه البطاقة.",
    },
    "Aucune fiche culturelle à retirer.": {
        "en": "No cultural sheet to remove.",
        "ar": "لا بطاقة ثقافية لسحبها.",
    },
    "Aucune fiche culturelle prête pour cette séquence.": {
        "en": "No cultural sheet is ready for this clip.",
        "ar": "لا توجد بطاقة ثقافية جاهزة لهذا المقطع.",
    },
    "La fiche attend la validation de l'archiveur.": {
        "en": "The sheet is waiting for the archive holder's approval.",
        "ar": "البطاقة بانتظار اعتماد صاحب الأرشيف.",
    },
    "Aucun document émis par Eterna ne correspond.": {
        "en": "No document issued by Eterna matches.",
        "ar": "لا توجد وثيقة صادرة عن Eterna مطابقة.",
    },
    # --- Licences et paiement ---
    "Le paiement simulé est désactivé : payez avec Flouci.": {
        "en": "Simulated payment is turned off: pay with Flouci.",
        "ar": "الدفع التجريبي معطّل: ادفع عبر Flouci.",
    },
    "Le paiement Flouci n'est pas configuré.": {
        "en": "Flouci payment is not set up.",
        "ar": "الدفع عبر Flouci غير مُعَدّ.",
    },
    "Licence introuvable.": {"en": "Licence not found.", "ar": "الترخيص غير موجود."},
    "Accès interdit.": {"en": "Access denied.", "ar": "الوصول ممنوع."},
    "Signature Flouci invalide.": {
        "en": "Invalid Flouci signature.",
        "ar": "توقيع Flouci غير صالح.",
    },
    "Le justificatif doit être un PDF, JPG ou PNG.": {
        "en": "The proof must be a PDF, JPG or PNG.",
        "ar": "يجب أن يكون الإثبات بصيغة PDF أو JPG أو PNG.",
    },
    "Le justificatif ne peut pas dépasser 10 Mo.": {
        "en": "The proof can't be larger than 10 MB.",
        "ar": "لا يمكن أن يتجاوز الإثبات 10 ميغابايت.",
    },
    "Facture introuvable. La licence n'a peut-être pas encore été payée.": {
        "en": "Invoice not found. The licence may not have been paid yet.",
        "ar": "الفاتورة غير موجودة. ربما لم يُدفع الترخيص بعد.",
    },
    "Les conditions d'utilisation doivent être acceptées.": {
        "en": "The terms of use must be accepted.",
        "ar": "يجب الموافقة على شروط الاستخدام.",
    },
    "Vous ne pouvez payer que vos propres licences.": {
        "en": "You can only pay for your own licences.",
        "ar": "لا يمكنك دفع سوى تراخيصك الخاصة.",
    },
    "Cette séquence n'est plus disponible : aucun paiement n'a été effectué.": {
        "en": "This clip is no longer available: no payment has been made.",
        "ar": "لم يعد هذا المقطع متاحًا: لم يتم أي دفع.",
    },
    "Les licences éducation sont gratuites et ne nécessitent pas de paiement.": {
        "en": "Education licences are free and need no payment.",
        "ar": "تراخيص التعليم مجانية ولا تتطلب أي دفع.",
    },
    "Le paiement Flouci est encore en cours.": {
        "en": "The Flouci payment is still in progress.",
        "ar": "لا يزال الدفع عبر Flouci جاريًا.",
    },
    "Le paiement Flouci n'a pas abouti : aucun montant n'a été débité.": {
        "en": "The Flouci payment did not go through: no amount was charged.",
        "ar": "لم يكتمل الدفع عبر Flouci: لم يُقتطع أي مبلغ.",
    },
    "Ce paiement Flouci ne correspond à aucune licence.": {
        "en": "This Flouci payment doesn't match any licence.",
        "ar": "لا يطابق هذا الدفع عبر Flouci أي ترخيص.",
    },
    "Ce paiement Flouci concerne une autre licence.": {
        "en": "This Flouci payment is for another licence.",
        "ar": "يخص هذا الدفع عبر Flouci ترخيصًا آخر.",
    },
    "Le montant payé ne correspond pas au prix de la licence.": {
        "en": "The amount paid doesn't match the licence price.",
        "ar": "المبلغ المدفوع لا يطابق سعر الترخيص.",
    },
    "Cette séquence n'a pas de prix documentaire défini par l'archiveur.": {
        "en": "The archive holder hasn't set a documentary price for this clip.",
        "ar": "لم يحدد صاحب الأرشيف سعرًا وثائقيًا لهذا المقطع.",
    },
    "Flouci n'a pas créé le paiement.": {
        "en": "Flouci did not create the payment.",
        "ar": "لم تُنشئ Flouci عملية الدفع.",
    },
    "Flouci ne connaît pas ce paiement.": {
        "en": "Flouci doesn't know this payment.",
        "ar": "لا تعرف Flouci عملية الدفع هذه.",
    },
    # --- Téléchargement ---
    "Choisissez la langue des sous-titres.": {
        "en": "Choose the subtitle language.",
        "ar": "اختر لغة الترجمة المرئية.",
    },
    "Aucune version restaurée n'existe pour cette séquence.": {
        "en": "No restored version exists for this clip.",
        "ar": "لا توجد نسخة مرمَّمة لهذا المقطع.",
    },
    "Préparation introuvable : relancez le téléchargement.": {
        "en": "Preparation not found: start the download again.",
        "ar": "التحضير غير موجود: أعد بدء التنزيل.",
    },
    "Préparation introuvable.": {
        "en": "Preparation not found.",
        "ar": "التحضير غير موجود.",
    },
    "Cette licence est suspendue : une personne filmée a demandé le retrait de la séquence. L'équipe Eterna examine la demande.": {
        "en": "This licence is suspended: a person filmed has asked for the clip to be removed. The Eterna team is reviewing the request.",
        "ar": "هذا الترخيص معلّق: طلب شخص ظاهر في التصوير سحب المقطع. يدرس فريق Eterna الطلب.",
    },
    "Cette licence a expiré. Une licence éducation se renouvelle depuis Mon espace.": {
        "en": "This licence has expired. An education licence is renewed from My space.",
        "ar": "انتهت صلاحية هذا الترخيص. يُجدَّد ترخيص التعليم من «مساحتي».",
    },
    "Cette licence n'est pas encore active : paiement ou justificatif en attente.": {
        "en": "This licence isn't active yet: payment or proof pending.",
        "ar": "هذا الترخيص غير نشط بعد: الدفع أو الإثبات قيد الانتظار.",
    },
    "Cette licence a expiré.": {
        "en": "This licence has expired.",
        "ar": "انتهت صلاحية هذا الترخيص.",
    },
    # --- Retraits et signalements ---
    "Indiquez qui fait la demande : la personne filmée, un proche ou un mandataire.": {
        "en": "Say who is making the request: the person filmed, a relative or a representative.",
        "ar": "حدّد من يقدّم الطلب: الشخص الظاهر في التصوير، أو أحد أقاربه، أو من ينوب عنه.",
    },
    "Cochez « Je certifie l'exactitude de ma demande ».": {
        "en": 'Tick "I certify that my request is accurate".',
        "ar": "ضع علامة على «أشهد بصحة طلبي».",
    },
    "La pièce d'identité doit être un PDF, un JPG ou un PNG.": {
        "en": "The ID document must be a PDF, a JPG or a PNG.",
        "ar": "يجب أن تكون وثيقة الهوية بصيغة PDF أو JPG أو PNG.",
    },
    "La pièce d'identité ne peut pas dépasser 10 Mo.": {
        "en": "The ID document can't be larger than 10 MB.",
        "ar": "لا يمكن أن تتجاوز وثيقة الهوية 10 ميغابايت.",
    },
    # --- Contact ---
    "Ce message est introuvable.": {
        "en": "This message can't be found.",
        "ar": "هذه الرسالة غير موجودة.",
    },
    # --- Espace de l'équipe ---
    "Demande introuvable.": {"en": "Request not found.", "ar": "الطلب غير موجود."},
    "Cette demande a déjà été décidée.": {
        "en": "This request has already been decided.",
        "ar": "اتُّخذ قرار بشأن هذا الطلب مسبقًا.",
    },
    "Un refus doit être motivé : écrivez la raison.": {
        "en": "A refusal needs a reason: write it.",
        "ar": "يجب تعليل الرفض: اكتب السبب.",
    },
    "La séquence n'est plus disponible : la licence ne peut pas être accordée.": {
        "en": "The clip is no longer available: the licence can't be granted.",
        "ar": "لم يعد المقطع متاحًا: لا يمكن منح الترخيص.",
    },
    "Signalement introuvable.": {"en": "Report not found.", "ar": "البلاغ غير موجود."},
    "Ce signalement a déjà été traité.": {
        "en": "This report has already been handled.",
        "ar": "عولج هذا البلاغ مسبقًا.",
    },
    "Ce compte archiveur est introuvable.": {
        "en": "This archive holder account can't be found.",
        "ar": "حساب صاحب الأرشيف هذا غير موجود.",
    },
    "Indiquez le motif du refus : l'archiveur le verra.": {
        "en": "Give the reason for declining: the archive holder will see it.",
        "ar": "اذكر سبب الرفض: سيراه صاحب الأرشيف.",
    },
    "Catégorie inconnue.": {"en": "Unknown category.", "ar": "فئة غير معروفة."},
    "Période attendue au format AAAA-MM.": {
        "en": "Period expected in YYYY-MM format.",
        "ar": "الفترة المتوقعة بصيغة YYYY-MM.",
    },
}

# Messages construits avec une valeur (f-string dans le code) : motif → traductions, où
# {0}, {1}… reprennent les groupes du motif.
MOTIFS: list[tuple[re.Pattern[str], dict[str, str]]] = [
    (
        re.compile(r"^Région inconnue : (.+)$"),
        {"en": "Unknown region: {0}", "ar": "منطقة غير معروفة: {0}"},
    ),
    (
        re.compile(r"^Lignes inconnues : (.+)$"),
        {"en": "Unknown lines: {0}", "ar": "أسطر غير معروفة: {0}"},
    ),
    (
        re.compile(r"^Personne inconnue : (.+)$"),
        {"en": "Unknown person: {0}", "ar": "شخص غير معروف: {0}"},
    ),
    (
        re.compile(r"^Code incorrect\. Il reste (\d+) essais?\.$"),
        {
            "en": "Incorrect code. {0} attempt(s) left.",
            "ar": "الرمز غير صحيح. المحاولات المتبقية: {0}.",
        },
    ),
    (
        re.compile(r"^Le fichier dépasse la taille maximale de (\d+) Mo\.$"),
        {
            "en": "The file is larger than the maximum size of {0} MB.",
            "ar": "يتجاوز الملف الحجم الأقصى البالغ {0} ميغابايت.",
        },
    ),
    (
        re.compile(r"^Format non accepté\. Formats acceptés : (.+)\.$"),
        {
            "en": "Format not accepted. Accepted formats: {0}.",
            "ar": "الصيغة غير مقبولة. الصيغ المقبولة: {0}.",
        },
    ),
    (
        re.compile(r"^Cette archive ne peut pas être signée \(statut : (.+)\)\.$"),
        {
            "en": "This archive can't be signed (status: {0}).",
            "ar": "لا يمكن توقيع هذا الأرشيف (الحالة: {0}).",
        },
    ),
    (
        re.compile(
            r"^Cette archive n'est pas en cours de vérification \(statut : (.+)\)\.$"
        ),
        {
            "en": "This archive isn't being reviewed (status: {0}).",
            "ar": "هذا الأرشيف ليس قيد المراجعة (الحالة: {0}).",
        },
    ),
    (
        re.compile(r"^La licence est déjà dans l'état « (.+) »\.$"),
        {
            "en": 'The licence is already in the "{0}" state.',
            "ar": "الترخيص في حالة «{0}» مسبقًا.",
        },
    ),
]


def langue_de(cookies: dict[str, str]) -> str:
    """Langue du site choisie par la personne ; le français par défaut."""
    langue = (cookies.get(NOM_COOKIE_LANGUE) or "").strip().lower()
    return langue if langue in LANGUES else "fr"


def traduire(message: str, langue: str) -> str:
    """Le message dans la langue demandée s'il est connu, sinon tel quel."""
    if langue == "fr" or not message:
        return message
    connu = MESSAGES.get(message)
    if connu and langue in connu:
        return connu[langue]
    for motif, traductions in MOTIFS:
        trouve = motif.match(message)
        if trouve and langue in traductions:
            return traductions[langue].format(*trouve.groups())
    return message


def traduire_detail(detail: Any, langue: str) -> Any:
    """`detail` d'une erreur : un texte, ou un objet dont le champ « message » est un texte."""
    if isinstance(detail, str):
        return traduire(detail, langue)
    if isinstance(detail, dict) and isinstance(detail.get("message"), str):
        return {**detail, "message": traduire(detail["message"], langue)}
    return detail
