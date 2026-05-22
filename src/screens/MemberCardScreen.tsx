import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  Modal,
  SafeAreaView,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { fetchMemberCard } from '../services/api';
import CardSkeleton from '../components/CardSkeleton';
import { MemberCardResponse, CardSide } from '../types';

const { width } = Dimensions.get('window');
// On web, cap at 520 px so the card doesn't span the full browser viewport.
// On mobile, fill the screen width minus margins.
const CARD_WIDTH = Platform.OS === 'web' ? Math.min(width - 40, 520) : width - 40;
const CARD_HEIGHT = Math.round(CARD_WIDTH * (340 / 540));

// react-native-svg's web platform file does not export SvgXml, so on web we
// render the SVG as an <img> with a data URI — RNW maps Image to <img> and
// browsers handle SVG data URIs natively, preserving the viewBox scaling.
const CardSvg: React.FC<{ xml: string; width: number; height: number }> = (props) => {
  if (Platform.OS === 'web') {
    const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(props.xml)}`;
    return (
      <Image
        source={{ uri }}
        style={{ width: props.width, height: props.height }}
        resizeMode="contain"
      />
    );
  }
  const { SvgXml } = require('react-native-svg');
  return <SvgXml xml={props.xml} width={props.width} height={props.height} />;
};

const MemberCardScreen: React.FC = () => {
  const [memberData, setMemberData] = useState<MemberCardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<CardSide>('front');
  const [downloading, setDownloading] = useState<boolean>(false);
  const [exportingPDF, setExportingPDF] = useState<boolean>(false);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);

  const downloadViewRef = useRef<View>(null);

  useEffect(() => {
    loadMemberCard();
  }, []);

  const loadMemberCard = async (): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchMemberCard();
      setMemberData(data);
    } catch (err) {
      setError(
        'Unable to load member card.\nMake sure the mock server is running on port 3001.',
      );
      console.error('[MemberCard] fetch error:', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const buildPDFHtml = (frontSvg: string, backSvg: string): string => {
    const member = memberData!.member;
    const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { padding: 28px; background: #ffffff; font-family: Arial, Helvetica, sans-serif; }
    .container { max-width: 520px; margin: 0 auto; }
    .page-title {
      font-size: 14px; font-weight: 800; color: #1a237e;
      letter-spacing: 1px; text-align: center; margin-bottom: 4px;
    }
    .page-sub { font-size: 9px; color: #9e9e9e; text-align: center; margin-bottom: 22px; }
    .label {
      font-size: 8px; font-weight: 700; color: #5c6bc0;
      letter-spacing: 2.5px; margin-bottom: 7px; text-transform: uppercase;
    }
    svg { width: 100%; display: block; border-radius: 12px; box-shadow: 0 4px 14px rgba(0,0,0,0.18); }
    .cut-mark {
      display: flex; align-items: center; gap: 10px;
      margin: 18px 0; color: #90a4ae;
    }
    .cut-line { flex: 1; border-top: 1.5px dashed #b0bec5; }
    .cut-text { font-size: 10px; font-weight: 700; letter-spacing: 1.5px; white-space: nowrap; }
    .scissors { font-size: 13px; }
    .footer {
      margin-top: 22px; padding-top: 12px;
      border-top: 1px solid #eeeeee;
      font-size: 7.5px; color: #bdbdbd; text-align: center; line-height: 1.7;
    }
  </style>
</head>
<body>
  <div class="container">
    <p class="page-title">&#9670; MEDICOVER HEALTH PLAN — MEMBER CARD</p>
    <p class="page-sub">Generated ${date} &nbsp;·&nbsp; ${member.name} &nbsp;·&nbsp; ${member.memberId}</p>

    <p class="label">Front</p>
    ${frontSvg}

    <div class="cut-mark">
      <div class="cut-line"></div>
      <span class="scissors">&#9988;</span>
      <span class="cut-text">CUT HERE</span>
      <span class="scissors">&#9988;</span>
      <div class="cut-line"></div>
    </div>

    <p class="label">Back</p>
    ${backSvg}

    <div class="footer">
      This card is for identification purposes only. Protect your Member ID.<br/>
      MediCover Health Plan &copy; ${new Date().getFullYear()} &nbsp;&middot;&nbsp;
      Valid Through: ${member.validThrough} &nbsp;&middot;&nbsp;
      ${member.phone}
    </div>
  </div>
</body>
</html>`;
  };

  const handleExportPDF = async (): Promise<void> => {
    if (!memberData) return;

    if (Platform.OS === 'web') {
      const front = decodeSvg(memberData.frontImage);
      const back = decodeSvg(memberData.backImage);
      const blob = new Blob([buildPDFHtml(front, back)], { type: 'text/html' });
      const blobUrl = URL.createObjectURL(blob);
      const printWindow = window.open(blobUrl, '_blank');
      if (!printWindow) {
        URL.revokeObjectURL(blobUrl);
        Alert.alert('Popup Blocked', 'Please allow popups to export the member card.');
        return;
      }
      printWindow.addEventListener('load', () => {
        printWindow.print();
        URL.revokeObjectURL(blobUrl);
      });
      return;
    }

    try {
      setExportingPDF(true);
      const frontSvgStr = decodeSvg(memberData.frontImage);
      const backSvgStr = decodeSvg(memberData.backImage);

      const { uri } = await Print.printToFileAsync({
        html: buildPDFHtml(frontSvgStr, backSvgStr),
        base64: false,
      });

      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Save MediCover Member Card PDF',
        UTI: 'com.adobe.pdf',
      });
    } catch (err) {
      console.error('[PDF Export] error:', err);
      Alert.alert('Error', 'Failed to generate PDF. Please try again.');
    } finally {
      setExportingPDF(false);
    }
  };

  /**
   * Decodes a base64 byte[] (as returned by .NET Core System.Text.Json) back
   * to a UTF-8 string.  TextDecoder handles multi-byte characters correctly;
   * we fall back to atob() on platforms where TextDecoder is unavailable.
   */
  const decodeSvg = (base64Str: string): string => {
    try {
      const binary = atob(base64Str);
      if (typeof TextDecoder !== 'undefined') {
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        return new TextDecoder('utf-8').decode(bytes);
      }
      return binary;
    } catch {
      return base64Str;
    }
  };

  const handleDownloadPress = (): void => {
    if (!memberData) return;
    setShowPreviewModal(true);
  };

  const handleSaveToGallery = async (): Promise<void> => {
    if (Platform.OS === 'web') {
      if (!memberData) return;
      const front = decodeSvg(memberData.frontImage);
      const back = decodeSvg(memberData.backImage);
      const W = 540, H = 340;
      const toDataUri = (svg: string) =>
        `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      const combinedSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H * 2 + 60}" width="${W}" height="${H * 2 + 60}">
  <text x="${W / 2}" y="16" text-anchor="middle" font-family="Arial" font-size="11" fill="#5c6bc0" letter-spacing="2" font-weight="bold">FRONT</text>
  <image href="${toDataUri(front)}" x="0" y="22" width="${W}" height="${H}"/>
  <line x1="20" y1="${22 + H + 12}" x2="${W - 20}" y2="${22 + H + 12}" stroke="#90a4ae" stroke-width="1.5" stroke-dasharray="8,4"/>
  <text x="${W / 2}" y="${22 + H + 28}" text-anchor="middle" font-family="Arial" font-size="10" fill="#90a4ae" letter-spacing="1.5" font-weight="bold">✂  CUT HERE  ✂</text>
  <text x="${W / 2}" y="${22 + H + 44}" text-anchor="middle" font-family="Arial" font-size="11" fill="#5c6bc0" letter-spacing="2" font-weight="bold">BACK</text>
  <image href="${toDataUri(back)}" x="0" y="${22 + H + 50}" width="${W}" height="${H}"/>
</svg>`;
      const blob = new Blob([combinedSvg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'MediCover-MemberCard.svg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShowPreviewModal(false);
      return;
    }

    try {
      setDownloading(true);
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Gallery access is needed to save the card image.');
        return;
      }

      const uri = await captureRef(downloadViewRef, { format: 'png', quality: 1.0 });

      if (Platform.OS === 'ios') {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Save MediCover Member Card',
        });
      } else {
        const asset = await MediaLibrary.createAssetAsync(uri);
        await MediaLibrary.createAlbumAsync('MediCover Member Cards', asset, false);
        Alert.alert('Saved!', 'Card image saved to the "MediCover Member Cards" album in your gallery.');
      }

      setShowPreviewModal(false);
    } catch (err) {
      console.error('[Download] error:', err);
      Alert.alert('Error', 'Failed to save card. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  // ── Loading — shimmer skeleton ──────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>MediCover Health Plan</Text>
          <Text style={styles.headerSub}>My Member Card</Text>
        </View>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: 20 }]}>
          <CardSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Error ───────────────────────────────────────────────────────────────────
  if (error) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={loadMemberCard}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const frontSvg = memberData ? decodeSvg(memberData.frontImage) : '';
  const backSvg = memberData ? decodeSvg(memberData.backImage) : '';

  // ── Main UI ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>MediCover Health Plan</Text>
          <Text style={styles.headerSub}>My Member Card</Text>
        </View>

        {/* Member Info Banner */}
        {memberData && (
          <View style={styles.memberBanner}>
            <View>
              <Text style={styles.bannerName}>{memberData.member.name}</Text>
              <Text style={styles.bannerId}>ID: {memberData.member.memberId}</Text>
            </View>
            <View style={styles.bannerBadge}>
              <Text style={styles.bannerPlan}>{memberData.member.plan}</Text>
            </View>
          </View>
        )}

        {/* Card Display */}
        <View style={styles.cardArea}>
          <CardSvg
            xml={activeCard === 'front' ? frontSvg : backSvg}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
          />
          <Text style={styles.flipHint}>
            {activeCard === 'front'
              ? '← Tap "View Back" to see the back →'
              : '← Tap "View ID Card" to see the front →'}
          </Text>
        </View>

        {/* Toggle Buttons */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tab, activeCard === 'front' && styles.tabActive]}
            onPress={() => setActiveCard('front')}
            accessibilityRole="button"
            accessibilityLabel="View ID Card front"
          >
            <Text style={[styles.tabText, activeCard === 'front' && styles.tabTextActive]}>
              🪪  View ID Card
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeCard === 'back' && styles.tabActive]}
            onPress={() => setActiveCard('back')}
            accessibilityRole="button"
            accessibilityLabel="View card back"
          >
            <Text style={[styles.tabText, activeCard === 'back' && styles.tabTextActive]}>
              🔄  View Back
            </Text>
          </TouchableOpacity>
        </View>

        {/* Download Button */}
        <TouchableOpacity style={styles.downloadBtn} onPress={handleDownloadPress}>
          <Text style={styles.downloadBtnText}>⬇  Download Image (Front + Back)</Text>
        </TouchableOpacity>

        <Text style={styles.downloadHint}>
          Downloads both cards in a single image with a cut mark
        </Text>

        {/* Validity info */}
        {memberData && (
          <View style={styles.validRow}>
            <Text style={styles.validText}>Valid through: {memberData.member.validThrough}</Text>
            <Text style={styles.validText}>Member since: {memberData.member.memberSince}</Text>
          </View>
        )}
      </ScrollView>

      {/* ── Download Preview Modal ────────────────────────────────────────────── */}
      <Modal
        visible={showPreviewModal}
        animationType="slide"
        onRequestClose={() => setShowPreviewModal(false)}
      >
        <SafeAreaView style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Download Preview</Text>
            <TouchableOpacity onPress={() => setShowPreviewModal(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalScroll}>
            {/* This View is captured as PNG on "Save to Gallery" */}
            <View ref={downloadViewRef} style={styles.captureArea} collapsable={false}>
              <View style={styles.captureInner}>
                <Text style={styles.captureLabel}>FRONT</Text>
                <CardSvg xml={frontSvg} width={CARD_WIDTH} height={CARD_HEIGHT} />

                {/* Cut Mark */}
                <View style={styles.cutMark}>
                  <View style={styles.cutDash} />
                  <Text style={styles.cutText}>✂  CUT HERE</Text>
                  <View style={styles.cutDash} />
                </View>

                <Text style={styles.captureLabel}>BACK</Text>
                <CardSvg xml={backSvg} width={CARD_WIDTH} height={CARD_HEIGHT} />
              </View>
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            {/* Row 1: Save to Gallery + Export PDF */}
            <View style={styles.footerRow}>
              <TouchableOpacity
                style={[styles.saveBtn, downloading && styles.actionBtnDisabled]}
                onPress={handleSaveToGallery}
                disabled={downloading || exportingPDF}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {Platform.OS === 'web' ? '⬇  Download SVG' : '🖼  Save to Gallery'}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.pdfBtn, exportingPDF && styles.actionBtnDisabled]}
                onPress={handleExportPDF}
                disabled={downloading || exportingPDF}
              >
                {exportingPDF ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.pdfBtnText}>📄  Export PDF</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Row 2: Cancel */}
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setShowPreviewModal(false)}
              disabled={downloading || exportingPDF}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

export default MemberCardScreen;

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f0f4ff' },
  scroll: { paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#f0f4ff' },

  // Header
  header: {
    backgroundColor: '#1a237e',
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: 1 },
  headerSub: { fontSize: 13, color: '#90caf9', marginTop: 4 },

  // Member Banner
  memberBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 12,
    padding: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  bannerName: { fontSize: 18, fontWeight: '700', color: '#1a237e' },
  bannerId: { fontSize: 13, color: '#666', marginTop: 4 },
  bannerBadge: {
    backgroundColor: '#1a237e',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bannerPlan: { fontSize: 12, fontWeight: '700', color: '#FFD700' },

  // Card Area
  cardArea: { alignItems: 'center', marginTop: 20, marginHorizontal: 20 },
  flipHint: { fontSize: 11, color: '#888', marginTop: 8, fontStyle: 'italic' },

  // Tabs
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 12,
    backgroundColor: '#e8eaf6',
    padding: 4,
    gap: 4,
  },
  tab: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  tabActive: { backgroundColor: '#1a237e' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#5c6bc0' },
  tabTextActive: { color: '#fff' },

  // Download
  downloadBtn: {
    backgroundColor: '#1565c0',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#1565c0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  downloadBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  downloadHint: { textAlign: 'center', fontSize: 11, color: '#888', marginTop: 8 },

  // Valid info
  validRow: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 20, marginTop: 16 },
  validText: { fontSize: 11, color: '#999' },

  // Error
  errorIcon: { fontSize: 40, marginBottom: 12 },
  errorText: { fontSize: 14, color: '#c62828', textAlign: 'center', lineHeight: 22 },
  retryBtn: { marginTop: 20, backgroundColor: '#1a237e', borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  // Modal
  modalRoot: { flex: 1, backgroundColor: '#f0f4ff' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a237e',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  modalClose: { fontSize: 20, color: '#90caf9', fontWeight: '700', padding: 4 },
  modalScroll: { paddingBottom: 20 },

  // Capture area
  captureArea: { backgroundColor: '#f0f4ff' },
  captureInner: { padding: 20, alignItems: 'center', gap: 12 },
  captureLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5c6bc0',
    letterSpacing: 2,
    alignSelf: 'flex-start',
  },

  // Cut Mark
  cutMark: {
    flexDirection: 'row',
    alignItems: 'center',
    width: CARD_WIDTH,
    marginVertical: 4,
    gap: 8,
  },
  cutDash: {
    flex: 1,
    height: 1.5,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#90a4ae',
  },
  cutText: { fontSize: 12, color: '#90a4ae', fontWeight: '600', letterSpacing: 1 },

  // Modal footer
  modalFooter: {
    flexDirection: 'column',
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#90a4ae',
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#90a4ae', fontWeight: '600', fontSize: 14 },
  saveBtn: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#1565c0',
    paddingVertical: 14,
    alignItems: 'center',
  },
  pdfBtn: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#2e7d32',
    paddingVertical: 14,
    alignItems: 'center',
  },
  actionBtnDisabled: { backgroundColor: '#90a4ae' },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  pdfBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
