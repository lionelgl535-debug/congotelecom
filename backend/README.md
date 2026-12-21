# Comptes et rappels SpeedPay

Le site public fonctionne en mode présentation. Utiliser uniquement des données fictives. Le code indiqué à l’écran ne vérifie pas une identité. Les profils de test restent dans IndexedDB sur cet appareil, les sessions dans l’onglet. La déconnexion conserve le profil et la suppression locale l’efface avec son historique. Un navigateur partagé ne protège pas les profils de démonstration. Les numéros de reçu et la recherche dans le menu d’aide restent propres à ce navigateur. Aucun achat de test ne déclenche d’envoi réel.

## Raccordement des comptes

1. Utiliser un projet Supabase dédié et vide. Examiner ses tables et appliquer `accounts.sql` une fois avec le propriétaire de la base. Les comptes de test locaux ne doivent pas être importés. Vérifier les politiques RLS, les autorisations et les avis de sécurité avant ouverture. Conserver `speed_private` hors des schémas exposés.
2. Dans Auth, définir le domaine de production et son chemin exact comme URL de retour autorisée. Configurer le SMTP du service et les modèles de confirmation, connexion et modification d’adresse avec le code `{{ .Token }}`. Configurer les limites de débit et la protection anti-abus avant tout envoi public.
3. Pour Google, enregistrer le client OAuth dans la console Google, ajouter l’URI de retour affichée par Supabase, puis configurer le fournisseur dans Auth. Avec une adresse Gmail existante, vérifier le rattachement au bon compte. Le lien du téléphone secondaire se fait depuis Mon compte par un code supplémentaire. Si un compte créé par téléphone n’a pas d’adresse, l’ajouter dans le service d’identité avant d’activer le canal e-mail.
4. Activer Phone dans Auth, configurer son fournisseur SMS et tester les destinations congolaises avec des destinataires autorisés. Dans `account-config.js`, fournir `url` et la clé **publique** `publishableKey` (sb_publishable_…). Activer `google` et `sms` uniquement une fois les fournisseurs prêts. Ne jamais y inscrire de secret. Le formulaire d’authentification utilise le SDK Supabase, sans mot de passe Google saisi par SpeedPay.
5. Les profils et achats de présentation seront alors accessibles sur plusieurs appareils. Les simulations restent isolées dans `speed_demo_ledger`. Même un compte authentifié ne peut pas ajouter un paiement confirmé. Le numéro de box est celui enregistré ou saisi lors du dernier réabonnement. Il ne prouve pas la propriété du contrat.

## Achats et notifications réels

Le site n’a pas de fournisseur de paiement ni d’accès au fichier clients Congo Telecom. Il ne faut jamais transformer un clic sur Payer en confirmation opérateur. Le futur serveur de paiement doit authentifier l’événement, contrôler le titulaire et le contrat, obtenir la vraie date de fin et appeler, avec le rôle de service, `speed_confirm(p_customer,p_reference,p_box,p_expiry,p_gross,p_total)`. Les paramètres représentent l’UUID Auth, la référence opérateur unique, la box, la date de fin à Brazzaville, le prix avant remise et le total réellement débité en FCFA. Pour un client, la plus grande échéance confirmée fait foi. Le renouvellement réel et la facturation multi-box nécessitent le raccordement opérateur.

La fonction refuse les montants incohérents et les références réutilisées avec d’autres valeurs. Une transaction vaut un achat, quelle que soit la durée. Tous les six achats, la réduction de 15 % porte sur le prix hors frais. Les frais sont arrondis au franc supérieur à 3,5 % du net, plus 50 FCFA sous 10 000 FCFA et 100 FCFA à partir de 10 000 FCFA.

Installer `reminders.mjs` sur un serveur Node 22 ou supérieur hors de la racine web. Charger les variables suivantes avec le gestionnaire de secrets du serveur.

- `SUPABASE_URL` et `SUPABASE_SECRET` pour le serveur uniquement
- `RESEND_API_KEY` et `EMAIL_FROM` pour le domaine expéditeur validé
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` et `SMS_FROM` pour le numéro d’envoi autorisé
- `SITE_URL` pour le lien public dans les rappels
- `SEND_REMINDERS=yes` uniquement après les tests et l’autorisation de mise en service

Le fichier `reminders.cron` fournit la planification système horaire avec des chemins d’exemple à adapter. Ne pas placer le fichier de secrets dans le dépôt. Le traitement est désactivé par défaut. Il recontrôle l’accord de l’utilisateur et l’échéance, envoie un e-mail et un SMS sept jours avant expiration aux contacts vérifiés, puis un e-mail à J+7, J+14, etc. Il cesse à la désactivation des rappels ou au changement d’échéance. Les envois réussis sont enregistrés par client, date et canal. Une tâche en échec redevient disponible après 30 minutes le même jour. Prévoir une supervision des erreurs, des rejets et des limites d’envoi des fournisseurs. Un SMS accepté suivi d’une panne avant enregistrement peut être remis en file.

## Tests

Depuis la racine du projet, installer `@electric-sql/pglite@0.3.14` dans un environnement de test ou définir `PGLITE_MODULE` avec le chemin absolu du module. Exécuter `node tests/backend.mjs`. Les rôles Auth sont simulés dans une base PostgreSQL jetable. Les tests d’envoi utilisent des appels HTTP fictifs.

Pour reconstruire la présentation autonome, lancer `python3 tools/presentation.py`. La version HTML autonome reste toujours locale. Les archives contiennent uniquement les fichiers statiques.

## Sources

Les localités viennent de [GeoNames](https://www.geonames.org/) via cities.json et l’extrait congolais. Voir assets/geonames-SOURCE.txt. La saisie libre reste disponible. Les indicatifs sont fournis par libphonenumber-js. Les licences des bibliothèques sont dans assets.

[Codes par e-mail](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Google](https://supabase.com/docs/guides/auth/social-login/auth-google) · [Téléphone](https://supabase.com/docs/guides/auth/phone-login) · [Resend](https://resend.com/docs/api-reference/emails/send-email) · [Twilio](https://www.twilio.com/docs/messaging/api/message-resource)
