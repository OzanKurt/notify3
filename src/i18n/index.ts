const en = {
    ok: 'OK',
    confirm: 'Confirm',
    cancel: 'Cancel',
    deny: 'No',
    close: 'Close',
    closeToast: 'Close notification',
    region: 'Notifications',
    loading: 'Loading',
    required: 'Please fill out this field',
    alert: 'Alert',
    dialog: 'Dialog',
};

export type Messages = typeof en;

export const MESSAGES: Record<'en' | 'tr' | 'de' | 'fr' | 'es', Messages> = {
    en,
    tr: {
        ok: 'Tamam',
        confirm: 'Onayla',
        cancel: 'Vazgeç',
        deny: 'Hayır',
        close: 'Kapat',
        closeToast: 'Bildirimi kapat',
        region: 'Bildirimler',
        loading: 'Yükleniyor',
        required: 'Lütfen bu alanı doldurun',
        alert: 'Uyarı',
        dialog: 'İletişim kutusu',
    },
    de: {
        ok: 'OK',
        confirm: 'Bestätigen',
        cancel: 'Abbrechen',
        deny: 'Nein',
        close: 'Schließen',
        closeToast: 'Benachrichtigung schließen',
        region: 'Benachrichtigungen',
        loading: 'Wird geladen',
        required: 'Bitte füllen Sie dieses Feld aus',
        alert: 'Hinweis',
        dialog: 'Dialog',
    },
    fr: {
        ok: 'OK',
        confirm: 'Confirmer',
        cancel: 'Annuler',
        deny: 'Non',
        close: 'Fermer',
        closeToast: 'Fermer la notification',
        region: 'Notifications',
        loading: 'Chargement',
        required: 'Veuillez remplir ce champ',
        alert: 'Alerte',
        dialog: 'Boîte de dialogue',
    },
    es: {
        ok: 'Aceptar',
        confirm: 'Confirmar',
        cancel: 'Cancelar',
        deny: 'No',
        close: 'Cerrar',
        closeToast: 'Cerrar notificación',
        region: 'Notificaciones',
        loading: 'Cargando',
        required: 'Complete este campo',
        alert: 'Alerta',
        dialog: 'Cuadro de diálogo',
    },
};

export function messages(locale: string): Messages {
    const language = locale.split(/[-_]/)[0]!.toLowerCase();
    return Object.prototype.hasOwnProperty.call(MESSAGES, language) ? MESSAGES[language as keyof typeof MESSAGES] : en;
}
