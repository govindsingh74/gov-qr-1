Fetches biodata through get_shared_profile / get_public_profile, renders the website
page in a WebView with ?embed=1, and intercepts tel/mailto/sms/whatsapp/https links
so they open in their native apps instead of the WebView.

Fixed bottom bar: Save Contact (expo-contacts), Share PDF (expo-print + expo-sharing,
built from pdfHtml.ts), Scan another. Level badge and remaining validity above the page.
