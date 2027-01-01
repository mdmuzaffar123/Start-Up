import { Alert, Platform } from 'react-native';
import { cacheDirectory, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

/**
 * Saves a page as a PDF, or shares it as `<name>.pdf`.
 * Android: the phone's own print screen, which shows the page and has "Save as PDF". iPhone: the share sheet, which has "Save to Files".
 * Throws with a message fit to show.
 */
export async function savePdf(html: string, name: string): Promise<void> {
  if (Platform.OS === 'web') return printPage(html, name);
  if (Platform.OS !== 'android') return share(html, name);
  const choice = await ask('Your PDF is ready', 'Save it on this phone, or send it on WhatsApp, email and other apps.', 'Share', 'Save as PDF');
  step(`chose ${choice}`);
  if (choice === 'Share') return share(html, name);
  if (!choice) return;
  try {
    await Print.printAsync({ html });
    step('print screen opened');
  } catch (e) {
    step(`no print screen: ${(e as Error).message}`);
    await share(html, name); // a few phones have no print screen
  }
}

async function share(html: string, name: string) {
  // The PDF's contents, not its file: on Android, Expo Go doesn't let the app read the folder that file is in.
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) throw new Error('The PDF could not be made.');
  const uri = `${cacheDirectory}${name}.pdf`;
  await writeAsStringAsync(uri, base64, { encoding: 'base64' });
  step('PDF made');
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this phone.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: name, UTI: 'com.adobe.pdf' });
  step('share list closed');
}

/** Shows in the Expo terminal while developing. */
const step = (what: string) => {
  if (__DEV__) console.log(`[pdf] ${what}`);
};

/** The button they pressed, or null if they closed it. */
const ask = (title: string, message: string, ...buttons: string[]) =>
  new Promise<string | null>((done) =>
    Alert.alert(title, message, buttons.map((text) => ({ text, onPress: () => done(text) })), { cancelable: true, onDismiss: () => done(null) })
  );

/** In a browser: its print window, which has "Save as PDF". (expo-print would print the app's screen instead of the page.) */
function printPage(html: string, name: string) {
  return new Promise<void>((done) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
    frame.onload = () => {
      const page = frame.contentWindow!;
      page.document.title = name; // the browser's suggested file name
      page.onafterprint = () => frame.remove();
      page.focus();
      page.print();
      done();
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
