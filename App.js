import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, KeyboardAvoidingView, Linking, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import useGame from './services/useGame';
import { usePlayerNickname } from './services/usePlayerNickname';
import { SessionManager } from './services/SessionManager';
import { api } from './services/LobbyService';
import { attachSoundPlayer, playUiSound, setSoundEnabled as setSoundEffectsEnabled } from './services/soundEffects';
import { applyBackendSuggestion, applyDictionaryTranslations, findDictionarySynonyms } from './services/wordSuggestions';
import { generateFakeEnglish } from './services/fakeEnglishGenerator';
import { formatOption } from './services/formatOption';
import { shuffleWords } from './services/flashcards';
import MiniGameScreen from './screens/MiniGameScreen';
import { APK_URL, fetchAvailableUpdate, isAndroidBrowser } from './services/appUpdate';
import SuggestionMagic from './components/SuggestionMagic';
import ClownButton from './components/ClownButton';
import CoffeeThanks from './components/CoffeeThanks';
import useSwipeCard from './components/useSwipeCard';
import ChampionCelebration from './components/ChampionCelebration';
import TieBreakRace from './components/TieBreakRace';
import EliminableOption from './components/OptionEliminationFx';
import { MiniGameAnswerButtons, MiniGameFeedbackFrame, MiniGameIntro, MiniGameQuestionCard, MiniGameTimer } from './components/MiniGameUI';

const LIGHT = { ink: '#202340', muted: '#626681', purple: '#5844C5', primary: '#5844C5', onPrimary: '#FFFFFF', pale: '#EDE9FF', cream: '#F8F6F0', yellow: '#FFDF78', heroAccent: '#FFDF78', green: '#D6F2DE', dictionaryFound: '#EAF6EC', dictionaryFoundBorder: '#C2DEC7', dictionaryMissing: '#FFF7DB', dictionaryMissingBorder: '#E6D58A', coral: '#FFE4DD', coffee: '#D8B18C', coffeeInk: '#38291F', white: '#FFFFFF', border: '#DFDDE8', field: '#FAF9FC', edge: '#EEECF2', divider: '#F0EFF4', subtle: '#F1F0F5', discarded: '#F2F1F3', errorInk: '#7B2D23', placeholder: '#85879A', success: '#39845B', successBorder: '#B6DFBF', heroTag: '#DAD3FF', heroText: '#F0EDFF', hint: '#FFF0D8', hintBorder: '#D99538', hintLetter: '#F3D19A', hintText: '#76501C', hintLabel: '#8C5A16', gift: '#FFF8E9', giftBorder: '#E8D8B7', giftIcon: '#F5E9CE' };
const DARK = { ink: '#F4F2FA', muted: '#B9BCD0', purple: '#B9AAFF', primary: '#7060D8', onPrimary: '#FFFFFF', pale: '#302B49', cream: '#171720', yellow: '#2D6664', heroAccent: '#BFE6D8', green: '#203C2D', dictionaryFound: '#24382C', dictionaryFoundBorder: '#3D6248', dictionaryMissing: '#3D3824', dictionaryMissingBorder: '#66582E', coral: '#482A28', coffee: '#D8B18C', coffeeInk: '#38291F', white: '#23232E', border: '#454554', field: '#2D2D39', edge: '#353541', divider: '#393945', subtle: '#33333F', discarded: '#30303A', errorInk: '#FFB7A9', placeholder: '#A8A9B8', success: '#77D69A', successBorder: '#3D6248', heroTag: '#E1DBFF', heroText: '#F5F2FF', hint: '#493923', hintBorder: '#D99538', hintLetter: '#6A4B27', hintText: '#F6D6A2', hintLabel: '#F6C779', gift: '#3D3824', giftBorder: '#66582E', giftIcon: '#51472D' };
const APP_VERSION = Constants.expoConfig?.version || '0.0.0';
let C = LIGHT;
let s;
const normalizeDictionaryText = value => String(value || '').normalize('NFKC').trim().toLowerCase();

function Button({ title, onPress, disabled, onDisabledPress, kind = 'primary', icon }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => Animated.spring(scale, { toValue: 0.97, useNativeDriver: Platform.OS !== 'web', speed: 35, bounciness: 4 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 28, bounciness: 6 }).start();
  return <Animated.View style={{ transform: [{ scale }] }}><Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled && !onDisabledPress }} disabled={disabled && !onDisabledPress} onPressIn={pressIn} onPressOut={pressOut} onPress={() => { if (disabled) { onDisabledPress?.(); return; } void playUiSound('tap'); onPress?.(); }} style={({ pressed }) => [s.button, kind === 'secondary' && s.buttonSecondary, kind === 'light' && s.buttonLight, disabled && s.disabled, pressed && s.pressed]}>
    {icon && <MaterialCommunityIcons name={icon} size={20} color={kind === 'primary' ? C.onPrimary : C.purple} />}
    <Text style={[s.buttonText, kind !== 'primary' && s.buttonAlt]}>{title}</Text>
  </Pressable></Animated.View>;
}
function ScreenEntrance({ children }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(progress, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 18, bounciness: 3 }).start(); }, [progress]);
  return <Animated.View style={{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>;
}
function Card({ children, style }) { const { width } = useWindowDimensions(); return <View style={[s.card, width < 380 && s.cardCompact, style]}>{children}</View>; }
function Label({ children }) { return <Text style={s.label}>{children}</Text>; }
function Input({ label, inputStyle, ...props }) { return <View style={s.inputWrap}><Label>{label}</Label><TextInput placeholderTextColor={C.placeholder} {...props} accessibilityLabel={label} style={[s.input, props.editable === false && s.inputLocked, inputStyle]} /></View>; }
function Heading({ eyebrow, title, subtitle }) { const { width } = useWindowDimensions(); return <View style={s.heading}>{eyebrow && <Text style={s.eyebrow}>{eyebrow}</Text>}<Text accessibilityRole="header" style={[s.title, width < 380 && s.titleCompact]}>{title}</Text>{subtitle && <Text style={s.subtitle}>{subtitle}</Text>}</View>; }
function Notice({ children, color = C.pale }) { return <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: color }]}><Text style={s.noticeText}>{children}</Text></View>; }
const RARITY_LEVELS = [
  { value: 'facile', label: 'Comune' },
  { value: 'medio', label: 'Insolita' },
  { value: 'difficile', label: 'Rara' },
];
const BOT_DIFFICULTIES = [
  { value: 'facile', label: 'Facile', icon: 'emoticon-happy-outline' },
  { value: 'medio', label: 'Medio', icon: 'speedometer-medium' },
  { value: 'difficile', label: 'Difficile', icon: 'fire' },
];
function RaritySlider({ value, onChange }) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, RARITY_LEVELS.findIndex(level => level.value === value));
  const updateFromX = locationX => {
    if (!width) return;
    const progress = Math.max(0, Math.min(1, (locationX - 12) / (width - 24)));
    onChange(RARITY_LEVELS[Math.round(progress * (RARITY_LEVELS.length - 1))].value);
  };
  const updateFromAccessibility = actionName => {
    const nextIndex = Math.max(0, Math.min(RARITY_LEVELS.length - 1, index + (actionName === 'increment' ? 1 : -1)));
    onChange(RARITY_LEVELS[nextIndex].value);
  };
  return <View style={s.rarityPicker}>
    <View style={s.rarityHeading}><Label>Rarità parola</Label><View style={s.rarityValue}><Text style={s.rarityValueText}>{RARITY_LEVELS[index].label}</Text></View></View>
    <View accessibilityRole="adjustable" accessibilityLabel="Rarità parola" accessibilityValue={{ min: 0, max: RARITY_LEVELS.length - 1, now: index, text: RARITY_LEVELS[index].label }} accessibilityActions={[{ name: 'increment', label: 'Aumenta rarità' }, { name: 'decrement', label: 'Diminuisci rarità' }]} onAccessibilityAction={event => updateFromAccessibility(event.nativeEvent.actionName)} onLayout={event => setWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => updateFromX(event.nativeEvent.locationX)} onResponderMove={event => updateFromX(event.nativeEvent.locationX)} style={s.raritySlider}>
      <View pointerEvents="none" style={s.rarityRail}>
        <View style={s.rarityTrack} />
        <View style={[s.rarityFill, { width: `${index * 50}%` }]} />
        {RARITY_LEVELS.map((level, stop) => <View key={level.value} style={[s.rarityStop, { left: `${stop * 50}%` }, index >= stop && s.rarityStopActive]} />)}
        <View style={[s.rarityThumb, { left: `${index * 50}%` }]} />
      </View>
    </View>
    <View style={s.rarityLabels}>{RARITY_LEVELS.map((level, stop) => <Text key={level.value} style={[s.rarityLabel, index === stop && s.rarityLabelActive]}>{level.label}</Text>)}</View>
  </View>;
}
const nameOf = (snap, id) => snap.players.find(p => p.id === id)?.nickname || 'Giocatore';
const optionOf = (round, id) => round.options.find(o => o.id === id)?.text || '—';

function ContactModal({ visible, onClose }) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const sendingRef = useRef(false);
  const close = () => {
    if (sendingRef.current) return;
    setMessage(''); setError(''); setSent(false); onClose();
  };
  const send = async () => {
    if (sendingRef.current || !message.trim()) return;
    sendingRef.current = true;
    setSending(true); setError('');
    try { await api.sendMessage(message); setSent(true); }
    catch (failure) { setError(failure.message || 'Non sono riuscito a inviare il messaggio. Riprova.'); }
    finally { sendingRef.current = false; setSending(false); }
  };
  return <Modal transparent visible={visible} animationType="fade" statusBarTranslucent onRequestClose={close}>
    <KeyboardAvoidingView style={s.contactBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.contactScroll}>
        <View accessibilityViewIsModal style={s.contactPanel}>
          <View style={s.contactTop}><View style={s.contactIcon}><MaterialCommunityIcons name={sent ? 'check' : 'message-text-outline'} size={26} color={C.errorInk} /></View><Pressable accessibilityRole="button" accessibilityLabel="Chiudi" disabled={sending} onPress={close} style={s.contactClose}><MaterialCommunityIcons name="close" size={23} color={C.muted} /></Pressable></View>
          {sent ? <><Text accessibilityRole="header" style={s.contactTitle}>Messaggio inviato!</Text><Text accessibilityLiveRegion="polite" style={s.subtitle}>Grazie per avermi scritto. A presto!</Text><Button title="Chiudi" onPress={close} /></> : <>
            <View style={s.contactHeading}><Text style={s.eyebrow}>DUE PAROLE CON FERNET</Text><Text accessibilityRole="header" style={s.contactTitle}>Scrivimi</Text><Text style={s.subtitle}>Un'idea, un suggerimento o qualcosa che non funziona? Sono tutto orecchi.</Text></View>
            <View style={s.contactField}><Label>Il tuo messaggio</Label><TextInput accessibilityLabel="Il tuo messaggio" multiline maxLength={1000} value={message} onChangeText={value => { setMessage(value); if (error) setError(''); }} editable={!sending} placeholder="Ciao! Volevo dirti che..." placeholderTextColor={C.placeholder} textAlignVertical="top" style={[s.input, s.contactInput]} /><Text style={s.contactCount}>{message.length}/1000</Text></View>
            {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.contactError}>{error}</Text>}
            <Button title={sending ? 'Invio in corso...' : 'Invia messaggio'} icon="send-outline" disabled={sending || !message.trim()} onPress={send} />
          </>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </Modal>;
}

function AppUpdateBanner() {
  const [offer, setOffer] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && isAndroidBrowser(navigator.userAgent)) setOffer({ title: 'Scarica l\'app per Android', text: 'Gioca più comodo con l\'app InGliSc!', action: 'Scarica', apkUrl: APK_URL });
      return undefined;
    }
    if (Platform.OS !== 'android') return undefined;
    let active = true;
    void fetchAvailableUpdate(APP_VERSION).then(update => {
      if (active && update) setOffer({ title: 'Nuova versione disponibile', text: `È uscita la versione ${update.version}: aggiorna per avere le ultime novità.`, action: 'Aggiorna', apkUrl: update.apkUrl });
    });
    return () => { active = false; };
  }, []);
  if (!offer || dismissed) return null;
  return <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.pale }}>
    <MaterialCommunityIcons name="android" size={28} color={C.purple} />
    <View style={{ flex: 1, minWidth: 0 }}><Text style={s.playerName}>{offer.title}</Text><Text style={s.helper}>{offer.text}</Text></View>
    <View style={{ gap: 4, alignItems: 'center' }}>
      <Pressable accessibilityRole="button" onPress={() => { void Linking.openURL(offer.apkUrl).catch(() => {}); }} style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14 }}><Text style={{ color: C.onPrimary, fontWeight: '800', fontSize: 13 }}>{offer.action}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Non ora" onPress={() => setDismissed(true)}><Text style={s.helper}>Non ora</Text></Pressable>
    </View>
  </View>;
}
function Home({ game, open, onCoffeeThanks, savedNickname }) {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const nicknameInput = useRef(null);
  const [nickname, setNickname] = useState(savedNickname || '');
  const [code, setCode] = useState('');
  const [roundCount, setRoundCount] = useState(3);
  const [expandedLobby, setExpandedLobby] = useState(null);
  const [contactOpen, setContactOpen] = useState(false);
  useEffect(() => { setNickname(savedNickname || ''); }, [savedNickname]);
  
  const offerCoffee = () => {
    const name = nickname.normalize('NFKC').trim();
    onCoffeeThanks(name);
    void game.offerCoffee();
  };
  const valid = nickname.normalize('NFKC').trim().length > 0 && nickname.normalize('NFKC').trim().length <= 30;
  const canJoin = valid && code.trim().length === 6 && !game.busy;
  return <View style={s.homeContent}>
    <ContactModal visible={contactOpen} onClose={() => setContactOpen(false)} />
    <AppUpdateBanner />
    <LinearGradient colors={C === DARK ? ['#37305F', '#25243E'] : ['#5142A2', '#403A79']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, compact && s.heroCompact]}>
      <View style={s.heroTop}><Text style={s.heroTag}>DHE GREITEST GHEIM</Text><Text style={s.heroSpark}>✳</Text></View>
      <Text style={[s.heroTitle, compact && s.heroTitleCompact]}>Speak English,{"\n"}play <Text style={{ color: C.heroAccent }}>InGliSc!</Text></Text>
      <Text style={s.heroText}>Tre giocatori, cinque parole e una sola risposta giusta. Pronti a mettervi alla prova?</Text>
      <View style={[s.heroPill, compact && s.heroPillCompact]}><MaterialCommunityIcons name="account-group-outline" size={17} color={C.ink} /><Text style={[s.heroPillText, compact && s.heroPillTextCompact]}>3 GIOCATORI  ·  3, 6, 9 O 12 MANCHE</Text></View>
    </LinearGradient>
    <Card><Heading eyebrow="SI COMINCIA" title="Entra in gioco" subtitle="Scegli un nickname e completa la squadra con amici o bot." />
      <Input ref={nicknameInput} label="Il tuo nickname" placeholder="Come ti chiami?" value={nickname} onChangeText={setNickname} maxLength={30} autoCapitalize="words" editable={!savedNickname} />
      <Input label="Codice lobby" placeholder="Es. ABC234" value={code} onChangeText={v => setCode(v.toUpperCase())} maxLength={6} autoCapitalize="characters" />
      <View style={s.lobbyList}><Text style={s.sectionTitle}>Lobby attive</Text>{game.openLobbies.length === 0 ? <Text style={s.helper}>Nessuna lobby attiva.</Text> : game.openLobbies.map(lobby => {
        const expanded = expandedLobby === lobby.code;
        const status = lobby.isInProgress ? 'Partita in corso' : lobby.joinable ? 'In attesa' : 'Completa';
        return <Pressable key={lobby.code} accessibilityRole="button" accessibilityLabel={`Lobby ${lobby.code}, creatore ${lobby.creatorNickname}, ${lobby.roundCount} manche, ${lobby.participantCount} su ${lobby.maxParticipants}, ${status}${lobby.joinable ? '' : ', non selezionabile per l’ingresso'}`} accessibilityState={{ expanded, selected: code === lobby.code }} onPress={() => { if (lobby.joinable) setCode(lobby.code); setExpandedLobby(current => current === lobby.code ? null : lobby.code); }} style={[s.lobbyItem, code === lobby.code && lobby.joinable && s.lobbyItemSelected, !lobby.joinable && s.lobbyItemUnavailable]}>
          <View style={s.lobbyItemTop}><View style={s.lobbyMain}><View style={s.lobbyCodeRow}><Text style={s.lobbyCode}>{lobby.code}</Text><Text style={[s.lobbyStatus, lobby.isInProgress ? s.lobbyStatusPlaying : lobby.joinable ? s.lobbyStatusWaiting : s.lobbyStatusFull]}>{status}</Text></View><Text style={s.lobbyCreator}>Creatore: {lobby.creatorNickname} · {lobby.roundCount} manche</Text></View><View style={s.lobbyCount}><Text style={s.lobbyParticipants}>{lobby.participantCount}/{lobby.maxParticipants}</Text><MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} /></View></View>
          {expanded && <View style={s.lobbyDetails}><Text style={s.lobbyDetailsLabel}>Partecipanti</Text><Text style={s.lobbyDetailsNames}>{lobby.participantNames.join(' · ')}</Text>{!lobby.joinable && <Text style={s.lobbyUnavailableText}>Questa lobby non accetta altri giocatori.</Text>}</View>}
        </Pressable>;
      })}</View>
      <Button kind={canJoin ? 'primary' : 'secondary'} title={valid ? 'Entra nella lobby' : 'Inserisci il nickname'} icon="arrow-right" disabled={!canJoin} onDisabledPress={!valid && !game.busy ? () => nicknameInput.current?.focus() : undefined} onPress={() => game.enter(code.trim(), nickname)} />
      <View style={s.divider}><View style={s.line} /><Text style={s.dividerText}>OPPURE CREA LOBBY</Text><View style={s.line} /></View>
      <View style={s.roundPicker}><View><Text style={s.label}>Numero di manche</Text><Text style={s.helper}>Puoi scegliere fino a 12 manche.</Text></View><View style={s.roundOptions}>{[3, 6, 9, 12].map(count => <Pressable key={count} accessibilityRole="radio" accessibilityState={{ checked: roundCount === count }} onPress={() => setRoundCount(count)} style={[s.roundOption, roundCount === count && s.roundOptionSelected]}><Text style={[s.roundOptionText, roundCount === count && s.roundOptionTextSelected]}>{count}</Text></Pressable>)}</View></View>
      <Button title="Crea lobby" icon="plus-circle-outline" disabled={!valid || game.busy} onPress={() => game.enter('', nickname, roundCount)} />
    </Card>
    <View style={s.quickGrid}>
      <View style={s.quickRow}><Pressable accessibilityRole="button" onPress={() => { void playUiSound('tap'); open('rules'); }} style={[s.quick, s.quickSurface]}><Text style={s.quickIcon}>✦</Text><Text style={s.quickTitle}>Come si gioca</Text><Text style={s.quickSub}>Le regole, semplici semplici →</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { void playUiSound('tap'); open('memo'); }} style={[s.quick, s.quickSurface, { backgroundColor: C.green }]}><Text style={s.quickIcon}>✏️</Text><Text style={s.quickTitle}>Memo parole</Text><Text style={s.quickSub}>La tua collezione →</Text></Pressable></View>
      <View style={s.quickRow}><Pressable accessibilityRole="button" accessibilityLabel="Scrivimi: segnala un bug, suggerimenti o proposte" onPress={() => { void playUiSound('tap'); setContactOpen(true); }} style={[s.quick, s.quickSurface, { backgroundColor: C.coral }]}><MaterialCommunityIcons name="message-text-outline" size={25} color={C.errorInk} /><Text style={s.quickTitle}>Scrivimi</Text><Text style={s.quickSub}>Segnala un bug, suggerimenti, proposte →</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Offrimi un caffè, ${game.coffeeCount} caffè offerti`} onPress={() => { void playUiSound('tap'); offerCoffee(); }} style={[s.quick, s.quickSurface, { backgroundColor: C.coffee }]}><Text style={[s.quickIcon, { color: C.coffeeInk }]}>☕</Text><Text style={[s.quickTitle, { color: C.coffeeInk }]}>Offrimi un caffè</Text><Text style={[s.quickSub, { color: C.coffeeInk }]}><Text style={{ fontWeight: '900' }}>{game.coffeeCount}</Text> caffè offerti</Text></Pressable></View>
    </View>
    <View style={s.footerSpacing}>
      <Text style={s.footnote}>Made with ❤️ by Fernet</Text>
      <Text accessibilityLabel={`Versione ${APP_VERSION}`} style={s.versionLabel}>v{APP_VERSION}</Text>
    </View>
  </View>;
}

function Rules() { return <View style={s.rulesPage}><Heading eyebrow="LE REGOLE" title="Piccola guida, grande gioco." subtitle="Tre partecipanti, amici o bot, e 3, 6, 9 oppure 12 manche: tutti fanno il paroliere a turno." />
  <View style={s.rulesList}>
    <Card><Text style={s.sectionTitle}>01  Il paroliere prepara</Text><Text style={s.body}>Scrive una parola o indizio in italiano, cinque opzioni inglesi distinte e indica la risposta corretta. Il gioco verifica la coppia parola-traduzione nel dizionario Wiktionary; una coppia non verificata limita a 2 i punti del paroliere se nessuno indovina.</Text></Card>
    <Card><Text style={s.sectionTitle}>02  Si sceglie e si scarta</Text><Text style={s.body}>Gli altri due scelgono in segreto, anche la stessa parola. Quando entrambi hanno scelto, le risposte diventano visibili. Il paroliere scarta una parola sbagliata, anche se scelta.</Text></Card>
    <Card><Text style={s.sectionTitle}>03  Conferma la scelta</Text><Text style={s.body}>Conferma la scelta iniziale oppure cambiala una volta. Se è stata scartata devi cambiarla. La conferma è definitiva.</Text></Card>
    <Card><Text style={s.sectionTitle}>04  Punteggi e vittoria</Text><Text style={s.body}>Ogni giocatore guadagna:</Text><View style={s.scoreHint}>
      <View style={s.rulesScoreRow}><View style={s.rulesScoreDescription}><MaterialCommunityIcons name="check-circle-outline" size={19} color={C.success} /><Text style={s.rulesScoreLabel}>Risposta giusta al primo colpo</Text></View><Text style={[s.rulesScorePoints, s.rulesScorePositive]}>+3</Text></View>
      <View style={s.rulesScoreRow}><View style={s.rulesScoreDescription}><MaterialCommunityIcons name="swap-horizontal-circle-outline" size={19} color={C.purple} /><Text style={s.rulesScoreLabel}>Risposta giusta dopo il cambio</Text></View><Text style={[s.rulesScorePoints, s.rulesScoreNeutral]}>+1</Text></View>
      <View style={s.rulesScoreRow}><View style={s.rulesScoreDescription}><MaterialCommunityIcons name="close-circle-outline" size={19} color={C.errorInk} /><Text style={s.rulesScoreLabel}>Risposta sbagliata</Text></View><Text style={[s.rulesScorePoints, s.rulesScoreZero]}>+0</Text></View>
    </View><Text style={s.body}>Il paroliere guadagna:</Text><View style={s.scoreHint}>
      <View style={s.rulesScoreRow}><View style={s.rulesScoreDescription}><MaterialCommunityIcons name="check-circle-outline" size={19} color={C.success} /><Text style={s.rulesScoreLabel}>Nessuno indovina, coppia nel dizionario</Text></View><Text style={[s.rulesScorePoints, s.rulesScorePositive]}>+3</Text></View>
      <View style={s.rulesScoreRow}><View style={s.rulesScoreDescription}><MaterialCommunityIcons name="alert-circle-outline" size={19} color={C.errorInk} /><Text style={s.rulesScoreLabel}>Nessuno indovina, coppia non verificata</Text></View><Text style={[s.rulesScorePoints, s.rulesScoreNeutral]}>+2</Text></View>
      <View style={s.rulesScoreRow}><View style={s.rulesScoreDescription}><MaterialCommunityIcons name="swap-horizontal-circle-outline" size={19} color={C.purple} /><Text style={s.rulesScoreLabel}>Solo uno indovina cambiando idea</Text></View><Text style={[s.rulesScorePoints, s.rulesScoreNeutral]}>+1</Text></View>
      <View style={s.rulesScoreRow}><View style={s.rulesScoreDescription}><MaterialCommunityIcons name="close-circle-outline" size={19} color={C.errorInk} /><Text style={s.rulesScoreLabel}>Negli altri casi</Text></View><Text style={[s.rulesScorePoints, s.rulesScoreZero]}>+0</Text></View>
    </View><Text style={s.body}>Alla fine delle manche scelte dal creatore vince chi ha più punti. Se c’è un pareggio in testa, i giocatori a pari merito affrontano uno spareggio di 60 secondi: ogni risposta giusta vale +1 e ogni errore −2. I punteggi si aggiornano in tempo reale; i bot giocano con velocità e precisione diverse in base alla difficoltà.</Text></Card>
    <Card><Text style={s.sectionTitle}>Per chi aspetta il paroliere</Text><Text style={s.body}>Quando non sei il paroliere, puoi allenarti con carte di traduzione mentre aspetti: ogni risposta giusta vale +1, ogni errore −2. Raggiungi 20 punti in 60 secondi per ottenere un aiuto nella scelta finale. Le parole incontrate si possono salvare nel Memo.</Text></Card>
  </View>
</View>; }
function Memo({ game, onStart }) { return <View style={s.memoPage}><Heading eyebrow="LA TUA COLLEZIONE" title="Memo parole" subtitle="Le parole salvate dai risultati restano solo su questo dispositivo." /><Pressable accessibilityRole="button" accessibilityLabel={`Apri flashcards, ${game.memo.length} ${game.memo.length === 1 ? 'parola' : 'parole'} disponibili`} onPress={onStart} style={({ pressed }) => [s.flashcardsButton, pressed && s.pressed]}><View style={s.flashcardsIconWrap}><MaterialCommunityIcons name="cards-outline" size={26} color={C.onPrimary} /></View><View style={s.flashcardsCopy}><Text style={s.flashcardsTitle}>Flashcards</Text><Text style={s.flashcardsSubtitle}>{game.memo.length ? `Ripassa le tue parole salvate · ${game.memo.length} disponibili` : 'Allenati nel memorizzare le parole salvate'}</Text></View><MaterialCommunityIcons name="arrow-right" size={22} color={C.purple} /></Pressable>{game.memo.length === 0 ? <Card><Text style={s.sectionTitle}>Ancora tutto da scrivere ✨</Text><Text style={s.body}>Alla fine di una manche puoi salvare la parola e la sua traduzione qui.</Text></Card> : game.memo.map((w, i) => <Card key={`${w.prompt}-${w.text}-${i}`}><View style={s.rowBetween}><View style={{ flex: 1 }}><Text style={s.word}>{w.prompt}</Text><Text style={s.body}>{w.text}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Elimina ${w.prompt} dal memo`} onPress={() => game.removeWord(i)} style={s.iconButton}><MaterialCommunityIcons name="trash-can-outline" size={24} color={C.purple} /></Pressable></View></Card>)}</View>; }

const FLASHCARD_SWIPE = 45;
function Flashcards({ words, onOpenMemo }) {
  const [deck, setDeck] = useState(() => shuffleWords(words));
  const [index, setIndex] = useState(0);
  const [known, setKnown] = useState([]);
  const [review, setReview] = useState([]);
  const [reviewMode, setReviewMode] = useState(false);
  const [finished, setFinished] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [animating, setAnimating] = useState(false);
  const flipProgress = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(1)).current;
  const swipeX = useRef(new Animated.Value(0)).current;
  const animationLock = useRef(false);
  const touchGesture = useRef(null);
  const suppressTap = useRef(false);
  const suppressTapTimer = useRef(null);
  const currentAnswer = useRef(null);
  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;
  useEffect(() => () => clearTimeout(suppressTapTimer.current), []);
  const currentWord = deck[index];
  const frontRotation = flipProgress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotation = flipProgress.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  currentAnswer.current = answer => {
    if (!currentWord || !flipped || animationLock.current) return;
    animationLock.current = true;
    setAnimating(true);
    if (answer) setKnown(items => [...items, currentWord]);
    else setReview(items => [...items, currentWord]);
    Animated.timing(swipeX, { toValue: answer ? 480 : -480, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start(({ finished: completed }) => {
      animationLock.current = false;
      if (!completed) {
        swipeX.setValue(0);
        setAnimating(false);
        return;
      }
      if (index + 1 >= deck.length) {
        setFinished(true);
        void playUiSound('success');
        return;
      }
      swipeX.setValue(0);
      flipProgress.setValue(0);
      enter.setValue(0);
      Animated.spring(enter, { toValue: 1, friction: 6, tension: 90, useNativeDriver: false }).start();
      setFlipped(false);
      setIndex(value => value + 1);
      setAnimating(false);
      void playUiSound('tap');
    });
  };
  const answerRef = useRef(currentAnswer.current);
  answerRef.current = currentAnswer.current;

  const flip = () => {
    if (suppressTap.current) {
      suppressTap.current = false;
      clearTimeout(suppressTapTimer.current);
      return;
    }
    if (animationLock.current || finished || !currentWord) return;
    animationLock.current = true;
    setAnimating(true);
    const next = flipped ? 0 : 1;
    Animated.timing(flipProgress, { toValue: next, duration: 520, useNativeDriver: Platform.OS !== 'web' }).start(({ finished: completed }) => {
      animationLock.current = false;
      setAnimating(false);
      if (completed) setFlipped(next === 1);
    });
    void playUiSound('tap');
  };

  const answer = wasKnown => answerRef.current(wasKnown);
  const suppressFollowingTap = () => {
    suppressTap.current = true;
    clearTimeout(suppressTapTimer.current);
    suppressTapTimer.current = setTimeout(() => { suppressTap.current = false; }, 350);
  };
  const panResponder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Platform.OS !== 'web' && flippedRef.current && !animationLock.current && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy),
    onPanResponderMove: (_, { dx }) => swipeX.setValue(dx),
    onPanResponderRelease: (_, { dx }) => {
      if (dx > FLASHCARD_SWIPE) answerRef.current(true);
      else if (dx < -FLASHCARD_SWIPE) answerRef.current(false);
      else Animated.spring(swipeX, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
    },
    onPanResponderTerminate: () => Animated.spring(swipeX, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start(),
  })).current;
  const handleTouchStart = event => {
    const touches = event.nativeEvent.touches;
    if (!flipped || touches?.length !== 1 || animationLock.current) {
      touchGesture.current = null;
      return;
    }
    touchGesture.current = { identifier: touches[0].identifier, startX: touches[0].clientX, startY: touches[0].clientY, horizontal: false };
  };
  const handleTouchMove = event => {
    const gesture = touchGesture.current;
    if (!gesture) return;
    const touch = Array.from(event.nativeEvent.touches || []).find(item => item.identifier === gesture.identifier);
    if (!touch) return;
    const dx = touch.clientX - gesture.startX;
    const dy = touch.clientY - gesture.startY;
    if (!gesture.horizontal && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) gesture.horizontal = true;
    if (gesture.horizontal) {
      swipeX.setValue(dx);
      event.preventDefault();
    }
  };
  const handleTouchEnd = event => {
    const gesture = touchGesture.current;
    touchGesture.current = null;
    if (!gesture?.horizontal) return;
    const touch = Array.from(event.nativeEvent.changedTouches || []).find(item => item.identifier === gesture.identifier);
    const dx = touch ? touch.clientX - gesture.startX : 0;
    suppressFollowingTap();
    if (dx > FLASHCARD_SWIPE) answerRef.current(true);
    else if (dx < -FLASHCARD_SWIPE) answerRef.current(false);
    else Animated.spring(swipeX, { toValue: 0, useNativeDriver: false }).start();
  };
  const resetTouchSwipe = () => {
    touchGesture.current = null;
    Animated.spring(swipeX, { toValue: 0, useNativeDriver: false }).start();
  };
  const swipeRotate = swipeX.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-10deg', '0deg', '10deg'], extrapolate: 'clamp' });
  const knownStamp = swipeX.interpolate({ inputRange: [0, 20, FLASHCARD_SWIPE + 30], outputRange: [0, 0.15, 1], extrapolate: 'clamp' });
  const reviewStamp = swipeX.interpolate({ inputRange: [-(FLASHCARD_SWIPE + 30), -20, 0], outputRange: [1, 0.15, 0], extrapolate: 'clamp' });
  const flipLift = flipProgress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.07, 1] });
  const enterScale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const remaining = deck.length - index - 1;

  const retryReview = () => {
    if (!review.length) return;
    setDeck(shuffleWords(review));
    setIndex(0);
    setKnown([]);
    setReview([]);
    setReviewMode(true);
    setFinished(false);
    setFlipped(false);
    flipProgress.setValue(0);
    swipeX.setValue(0);
  };

  if (!words.length) return <View style={s.flashcardsPage}><Heading eyebrow="ALLENAMENTO" title="Flashcards" subtitle="Le parole salvate diventano il tuo mazzo personale." /><Card><View style={s.flashcardsEmptyIcon}><MaterialCommunityIcons name="cards-outline" size={30} color={C.purple} /></View><Text style={s.sectionTitle}>Il mazzo è ancora vuoto</Text><Text style={s.body}>Salva una parola dal Memo dopo una manche e la ritroverai qui, pronta da ripassare.</Text><Button title="Vai al Memo parole" icon="bookmark-outline" onPress={onOpenMemo} /></Card></View>;

  if (finished) return <View style={s.flashcardsPage}><Heading eyebrow={reviewMode ? 'RIPASSO COMPLETATO' : 'SESSIONE COMPLETATA'} title={reviewMode ? 'Un altro giro fatto.' : 'Ottimo lavoro.'} subtitle={reviewMode ? 'Hai completato il ripasso delle parole selezionate.' : 'Ecco come è andato il tuo allenamento.'} />{known.length === deck.length && <ChampionCelebration height={260} title="Tutte giuste!" subtitle="Le sapevi tutte" />}<Card style={s.flashcardsSummary}><View style={s.flashcardsSummaryIcon}><MaterialCommunityIcons name="check-decagram-outline" size={32} color={C.success} /></View><View accessibilityRole="text" accessibilityLabel={`${known.length} su ${deck.length} parole ricordate`} style={s.flashcardsScoreRow}><Text style={s.flashcardsScore}>{known.length}</Text><Text style={s.flashcardsScoreTotal}>/ {deck.length}</Text></View><Text style={s.body}> {known.length === 1 ? 'parola ricordata' : 'parole ricordate'}</Text>{review.length > 0 && <View style={s.flashcardsMissed}><Text style={s.label}>DA RIPASSARE</Text>{review.map((word, wordIndex) => <View key={`${word.prompt}-${word.text}-${wordIndex}`} style={s.flashcardsMissedRow}><Text style={s.flashcardsMissedWord}>{word.prompt}</Text><Text style={s.flashcardsMissedTranslation}>{word.text}</Text></View>)}</View>}<View style={s.flashcardsActions}>{review.length > 0 && <Button title={`Ripassa ${review.length} ${review.length === 1 ? 'parola' : 'parole'}`} icon="refresh" onPress={retryReview} />}<Button kind="secondary" title="Torna al Memo" icon="bookmark-outline" onPress={onOpenMemo} /></View></Card></View>;

  return <View style={s.flashcardsPage}>
    <Heading eyebrow={reviewMode ? 'SECONDO GIRO' : 'ALLENAMENTO'} title="Flashcards" subtitle="Tocca per rivelare la traduzione, poi scorri a destra se la sapevi o a sinistra per ripassarla." />
    <View style={s.flashcardsProgressRow}><Text style={s.flashcardsProgressText}>{index + 1} <Text style={s.flashcardsProgressMuted}>/ {deck.length}</Text></Text><Text style={s.flashcardsProgressLabel}>{reviewMode ? 'RIPASSO' : 'IL TUO MAZZO'}</Text></View>
    <View accessibilityRole="progressbar" accessibilityLabel={`Carta ${index + 1} di ${deck.length}`} accessibilityValue={{ min: 0, max: deck.length, now: index + 1 }} style={s.flashcardsTrack}><View style={[s.flashcardsTrackFill, { width: `${((index + 1) / deck.length) * 100}%` }]} /></View>
    <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', paddingBottom: 22 }}>
    {[2, 1].filter(depth => remaining >= depth).map(depth => <Animated.View key={depth} pointerEvents="none" style={[s.flashcardGhost, { top: 0, transform: [{ translateY: depth * 10 }, { scale: 1 - depth * 0.05 }], opacity: 1 - depth * 0.25 }]} />)}
    <Animated.View
      {...(Platform.OS === 'web' ? {
        onTouchStart: handleTouchStart,
        onTouchMove: handleTouchMove,
        onTouchEnd: handleTouchEnd,
        onTouchCancel: resetTouchSwipe,
      } : panResponder.panHandlers)}
      style={[s.flashcardStage, { transform: [{ translateX: swipeX }, { rotate: swipeRotate }, { scale: Animated.multiply(enterScale, flipLift) }] }, Platform.OS === 'web' && s.flashcardTouchStage]}
    >
    <Pressable accessibilityRole="button" accessibilityLabel={flipped ? `${currentWord.prompt}, traduzione: ${currentWord.text}` : `${currentWord.prompt}, tocca per rivelare la traduzione`} accessibilityHint={flipped ? 'Scorri a destra se la sapevi o a sinistra per ripassarla' : 'Gira la carta per vedere la traduzione inglese'} accessibilityState={{ expanded: flipped }} onPress={flip} style={s.flashcardStageCard}>
      <Animated.View pointerEvents="none" accessibilityElementsHidden={flipped} importantForAccessibility={flipped ? 'no-hide-descendants' : 'yes'} style={[s.flashcardFace, s.flashcardFront, { transform: [{ perspective: 1000 }, { rotateY: frontRotation }] }]}>
        <View style={s.flashcardFaceTop}><View style={s.flashcardTag}><Text style={s.flashcardTagText}>ITALIANO</Text></View><MaterialCommunityIcons name="cards-outline" size={22} color={C.heroAccent} /></View>
        <Text adjustsFontSizeToFit minimumFontScale={0.58} numberOfLines={3} style={[s.flashcardWord, { color: C.onPrimary }]}>{currentWord.prompt}</Text>
        <View style={s.flashcardHint}><MaterialCommunityIcons name="gesture-tap" size={19} color={C.heroAccent} /><Text style={s.flashcardHintText}>Tocca per girare</Text></View>
      </Animated.View>
      <Animated.View pointerEvents="none" accessibilityElementsHidden={!flipped} importantForAccessibility={flipped ? 'yes' : 'no-hide-descendants'} style={[s.flashcardFace, s.flashcardBack, { transform: [{ perspective: 1000 }, { rotateY: backRotation }] }]}>
        <View style={s.flashcardFaceTop}><View style={s.flashcardTagBack}><Text style={s.flashcardTagBackText}>INGLESE</Text></View><MaterialCommunityIcons name="check-circle-outline" size={22} color={C.success} /></View>
        <Text adjustsFontSizeToFit minimumFontScale={0.58} numberOfLines={3} style={s.flashcardTranslation}>{currentWord.text}</Text>
        <Text style={s.flashcardHintBack}>Scorri a destra: la sapevo · a sinistra: da ripassare</Text>
      </Animated.View>
    </Pressable>
    <Animated.View pointerEvents="none" style={[s.flashcardStamp, s.flashcardStampKnown, { opacity: knownStamp }]}><MaterialCommunityIcons name="check-bold" size={22} color="#1E7B4B" /><Text style={[s.flashcardStampText, { color: '#1E7B4B' }]}>LA SAPEVO</Text></Animated.View>
    <Animated.View pointerEvents="none" style={[s.flashcardStamp, s.flashcardStampReview, { opacity: reviewStamp }]}><MaterialCommunityIcons name="refresh" size={22} color="#B3261E" /><Text style={[s.flashcardStampText, { color: '#B3261E' }]}>DA RIPASSARE</Text></Animated.View>
    </Animated.View>
    </View>
    {flipped ? <View style={s.flashcardsChoices}><Pressable accessibilityRole="button" disabled={animating} onPress={() => answer(false)} style={({ pressed }) => [s.flashcardChoice, s.flashcardChoiceReview, pressed && s.pressed]}><MaterialCommunityIcons name="refresh" size={20} color={C.errorInk} /><Text style={[s.flashcardChoiceText, { color: C.errorInk }]}>Da ripassare</Text></Pressable><Pressable accessibilityRole="button" disabled={animating} onPress={() => answer(true)} style={({ pressed }) => [s.flashcardChoice, s.flashcardChoiceKnown, pressed && s.pressed]}><MaterialCommunityIcons name="check" size={20} color={C.ink} /><Text style={s.flashcardChoiceText}>La sapevo</Text></Pressable></View> : <Text style={s.flashcardsInstruction}>Prova a ricordarla prima di girare la carta.</Text>}
  </View>;
}

function Setup({ game, snap }) {
  const [form, setForm] = useState({ prompt: '', options: ['', '', '', '', ''], correct: null, suggested: null });
  const [replaceConfirmation, setReplaceConfirmation] = useState(false);
  const manualSuggestion = useRef(null);
  const [difficulty, setDifficulty] = useState('facile');
  const [lookup, setLookup] = useState({ status: 'idle', translations: [] });
  const [suggestionBusy, setSuggestionBusy] = useState(false);
  const [dictionaryError, setDictionaryError] = useState('');
  const { prompt, options, correct, suggested } = form;
  const promptHasText = Boolean(prompt.normalize('NFKC').trim());
  useEffect(() => {
    if (suggested || !promptHasText || !game.session) { setLookup({ status: 'idle', translations: [] }); return; }
    const controller = new AbortController();
    setLookup({ status: 'loading', translations: [] });
    const timer = setTimeout(() => {
      api.dictionary(game.session, prompt, controller.signal).then(result => {
        setLookup({ status: 'ready', translations: result.translations });
        setForm(current => applyDictionaryTranslations(current, result.translations, prompt));
      })
        .catch(() => { if (!controller.signal.aborted) setLookup({ status: 'error', translations: [] }); });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [prompt, promptHasText, suggested, game.session]);
  const known = new Set(lookup.translations.map(item => item.translation_key));
  const dictionaryMatches = options.flatMap((option, index) => known.has(option.normalize('NFKC').trim().toLowerCase()) ? [index] : []);
  const promptInDictionary = Boolean(suggested) || lookup.translations.length > 0;
  const dictionaryCorrectIndex = suggested ? suggested.index : dictionaryMatches.length === 1 ? dictionaryMatches[0] : null;
  const selectedCorrect = dictionaryCorrectIndex ?? correct;
  const promptInputStyle = promptHasText && (suggested || lookup.status === 'ready') ? {
    backgroundColor: promptInDictionary ? C.dictionaryFound : C.dictionaryMissing,
    borderColor: promptInDictionary ? C.dictionaryFoundBorder : C.dictionaryMissingBorder,
  } : null;
  const updateForm = changes => {
    if (form.suggested) return;
    const updated = { ...form, ...changes };
    const previousSuggestion = manualSuggestion.current;
    if (previousSuggestion && typeof changes.prompt === 'string' && normalizeDictionaryText(changes.prompt) !== previousSuggestion.prompt) {
      if (normalizeDictionaryText(form.options[previousSuggestion.index]) === normalizeDictionaryText(previousSuggestion.translation)) {
        updated.options = [...updated.options];
        updated.options[previousSuggestion.index] = '';
        updated.correct = null;
      }
      manualSuggestion.current = null;
    }
    setForm(updated);
    setReplaceConfirmation(false);
  };
  const [suggestionDone, setSuggestionDone] = useState(0);
  const suggest = async () => {
    if (suggestionBusy) return;
    setSuggestionBusy(true); setDictionaryError(''); setReplaceConfirmation(false);
    try {
      const result = await api.suggestion(game.session, difficulty);
      setForm(old => applyBackendSuggestion(old, result.suggestion));
      setSuggestionDone(count => count + 1);
    } catch (error) { setDictionaryError(error.message || 'Impossibile generare il suggerimento.'); }
    finally { setSuggestionBusy(false); }
  };
  const generateSuggestion = () => {
    const hasExistingContent = prompt.trim() || options.some(option => option.trim());
    if (!suggested && hasExistingContent) setReplaceConfirmation(true);
    else suggest();
  };
  const generateFakeOption = index => {
    if (suggested || selectedCorrect === null || selectedCorrect === index) return;
    const fakeOption = generateFakeEnglish({
      prompt,
      answer: options[selectedCorrect],
      synonyms: suggested?.synonyms?.length ? suggested.synonyms : findDictionarySynonyms(prompt),
      exclude: [...options, ...lookup.translations.map(item => item.translation)],
    });
    if (fakeOption) updateForm({ options: options.map((option, optionIndex) => optionIndex === index ? fakeOption : option) });
  };
  const normalized = options.map(v => v.normalize('NFKC').trim());
  const duplicateIndexes = normalized.flatMap((value, index) => value && normalized.some((other, otherIndex) => otherIndex !== index && other.toLowerCase() === value.toLowerCase()) ? [index] : []);
  const valid = prompt.normalize('NFKC').trim().length > 0 && normalized.every(Boolean) && duplicateIndexes.length === 0 && selectedCorrect !== null && dictionaryMatches.length <= 1 && (suggested || lookup.status === 'ready');
  return <Card><Heading eyebrow="TOCCA A TE" title="Prepara la manche" subtitle="Scrivi un indizio in italiano e cinque opzioni inglesi diverse. Seleziona quella giusta: resterà segreta." />
    <View style={s.suggestionPanel}><RaritySlider value={difficulty} onChange={setDifficulty} /><View style={s.suggestionButton}><Button kind="secondary" title={suggestionBusy ? 'Generazione…' : 'Genera suggerimento'} icon="creation" disabled={suggestionBusy} onPress={generateSuggestion} /></View><SuggestionMagic busy={suggestionBusy} doneKey={suggestionDone} theme={C} /></View>
    {!!dictionaryError && <Text accessibilityRole="alert" style={s.errorText}>{dictionaryError}</Text>}
    <Text style={s.helper}>Il suggerimento genera la parola e tutte e cinque le opzioni. Passa alla compilazione manuale per modificarle.</Text>
    <Text style={s.helper}>Fonti: <Text accessibilityRole="link" onPress={() => { void Linking.openURL('https://kaikki.org/dictionary/Italian/').catch(() => {}); }} style={s.attributionLink}>Wiktionary tramite Kaikki.org/Wiktextract</Text> e <Text accessibilityRole="link" onPress={() => { void Linking.openURL('https://github.com/hermitdave/FrequencyWords').catch(() => {}); }} style={s.attributionLink}>FrequencyWords (hermitdave, OpenSubtitles)</Text>. I dati sono stati estratti, normalizzati, filtrati e indicizzati; licenza <Text accessibilityRole="link" onPress={() => { void Linking.openURL('https://creativecommons.org/licenses/by-sa/4.0/').catch(() => {}); }} style={s.attributionLink}>CC BY-SA 4.0</Text>.</Text>
    {replaceConfirmation && <><Notice color={C.coral}>La nuova generazione sostituirà la parola e le opzioni già compilate.</Notice><View style={{ gap: 6 }}><Button kind="light" title="Mantieni la compilazione" icon="close" onPress={() => setReplaceConfirmation(false)} /><Button title="Sostituisci e genera" icon="creation" onPress={suggest} /></View></>}
    {suggested && (
      <>
        <Text style={s.helper}>Parola e opzioni generate sono bloccate. Passa alla compilazione manuale per rivederle e modificarle.</Text>
        {!!suggested.sense && <Text style={s.helper}>Accezione: {suggested.sense}</Text>}
        {suggested.wordRarityKnown === false && <Text style={s.helper}>Frequenza della parola non disponibile.</Text>}
        {suggested.synonyms.length > 0 && <Text style={s.helper}>Possibili sinonimi: {suggested.synonyms.join(', ')}. Verifica che il significato sia adatto.</Text>}
      </>
    )}
    <Input label="Parola o indizio italiano" placeholder="Es. gatto" value={prompt} editable={!suggested} onChangeText={v => updateForm({ prompt: v })} maxLength={120} inputStyle={promptInputStyle} />
    {promptHasText && <Text style={s.helper}>{suggested || lookup.status === 'ready' ? (promptInDictionary ? 'Presente nel dizionario Wiktionary.' : 'Non trovata nel dizionario Wiktionary.') : lookup.status === 'error' ? 'Dizionario non disponibile.' : 'Verifica del dizionario…'}</Text>}
    {promptHasText && !suggested && lookup.status === 'ready' && dictionaryCorrectIndex === null && <Notice color={C.dictionaryMissing}>Parola e traduzione corretta non sono entrambe verificate nel dizionario. Se nessuno indovina, il paroliere otterrà al massimo 2 punti.</Notice>}
    {dictionaryMatches.length > 1 && <Notice color={C.coral}>Più opzioni sono traduzioni note: lascia una sola risposta corretta.</Notice>}
    {options.map((value, i) => {
      const dictionaryCorrect = dictionaryCorrectIndex === i;
      const lockedCorrect = dictionaryCorrect || suggested?.index === i;
      const fakeOptionDisabled = !!suggested || !promptHasText || selectedCorrect === null || selectedCorrect === i || !options[selectedCorrect]?.trim();
      const optionInputStyle = lockedCorrect ? { backgroundColor: C.dictionaryFound, borderColor: C.dictionaryFoundBorder } : null;
      return <View key={i} style={s.setupRow}><View style={{ flex: 1 }}><Input label={`Opzione ${i + 1}${suggested?.index === i ? ' · corretta (bloccata)' : dictionaryCorrect ? ' · corretta dal dizionario (bloccata)' : ''}${duplicateIndexes.includes(i) ? ' · duplicata' : ''}`} placeholder="Parola inglese" value={value} editable={!suggested && !dictionaryCorrect} onChangeText={v => updateForm({ options: options.map((x, n) => n === i ? v : x) })} inputStyle={optionInputStyle} /></View><ClownButton accessibilityRole="button" accessibilityLabel={`Genera opzione fake inglese ${i + 1}`} accessibilityHint={`Crea una variante meme di ${prompt}`} accessibilityState={{ disabled: fakeOptionDisabled }} disabled={fakeOptionDisabled} onPress={() => generateFakeOption(i)} style={[s.fakeOptionButton, fakeOptionDisabled && s.fakeOptionButtonDisabled]} emojiStyle={s.fakeOptionEmoji} /><Pressable accessibilityRole="radio" accessibilityLabel={`Opzione ${i + 1} corretta`} accessibilityState={{ checked: selectedCorrect === i, disabled: !!suggested || dictionaryCorrectIndex !== null }} disabled={!!suggested || dictionaryCorrectIndex !== null} onPress={() => updateForm({ correct: i })} style={[s.radio, selectedCorrect === i && s.radioOn]}><MaterialCommunityIcons name={selectedCorrect === i ? 'check' : 'check-outline'} size={21} color={selectedCorrect === i ? 'white' : C.muted} /></Pressable></View>;
    })}
    {suggested && <Button kind="light" title="Passa alla compilazione manuale" icon="pencil-outline" onPress={() => { manualSuggestion.current = { prompt: normalizeDictionaryText(prompt), index: suggested.index, translation: options[suggested.index] }; setForm(old => ({ ...old, suggested: null })); setReplaceConfirmation(false); }} />}
    {duplicateIndexes.length > 0 && <Notice color={C.coral}>Le opzioni {duplicateIndexes.map(index => index + 1).join(', ')} sono uguali. Inserisci parole diverse per continuare.</Notice>}
    <Text style={s.helper}>{suggested || dictionaryCorrectIndex !== null ? '✓ La risposta corretta è selezionata automaticamente e bloccata.' : '✓ Indica la risposta corretta.'}</Text><Button title="Procedi" icon="arrow-right" disabled={!valid || game.busy || suggestionBusy} onPress={() => game.action('setup', { prompt, options, correctIndex: selectedCorrect, ...(suggested?.sense ? { sense: suggested.sense } : {}) })} />
  </Card>;
}

function Choices({ game, snap }) {
  const r = snap.round, master = r.wordmasterId === snap.me;
  const [selected, setSelected] = useState(null);
  const me = snap.players.find(player => player.id === snap.me);
  const initial = r.initialChoices.find(c => c.playerId === snap.me)?.optionId;
  const done = r.initialSubmittedPlayerIds.includes(snap.me);
  const finalDone = r.finalConfirmedPlayerIds.includes(snap.me);
  const phase = snap.phase;
  const hintedOptionId = r.hintedOptionId;
  const canUseGift = phase === 'final-choices' && !master && me?.miniGameWon && !me?.hintUsed;
  const known = r.id && game.secret?.code === snap.code && game.secret?.playerId === snap.me && game.secret?.roundId === r.id && game.secret?.prompt === r.prompt ? game.secret.text : null;
  const selectedFinal = (selected && selected !== r.discardedOptionId && selected !== hintedOptionId)
    ? selected
    : (initial !== r.discardedOptionId && initial !== hintedOptionId ? initial : null);
  const selection = phase === 'final-choices' ? selectedFinal : selected;
  const canChoose = (phase === 'initial-choices' && !master && !done) || (phase === 'discard' && master) || (phase === 'final-choices' && !master && !finalDone);
  let title = '', subtitle = '';
  if (phase === 'initial-choices') { title = master ? 'Le scelte sono in corso' : done ? 'Scelta inviata!' : 'Qual è la parola giusta?'; subtitle = master || done ? 'Aspettiamo che entrambi i giocatori scelgano.' : 'Scegli una risposta. Sarà visibile quando entrambi avranno scelto.'; }
  if (phase === 'discard') { title = master ? 'Scarta una parola' : 'Il paroliere sta scegliendo'; subtitle = master ? 'Elimina una parola sbagliata, anche se è stata scelta.' : 'Le scelte sono visibili. Aspetta lo scarto del paroliere.'; }
  if (phase === 'final-choices') { title = master ? 'Conferma finale' : finalDone ? 'Scelta confermata!' : 'Conferma la tua risposta'; subtitle = master || finalDone ? 'Aspettiamo le conferme dei giocatori.' : initial === r.discardedOptionId ? 'La tua prima scelta è stata scartata: devi cambiarla.' : 'Mantieni la tua scelta o cambiala una volta. La conferma è definitiva.'; }
  const promptRequest = master ? 'HAI CHIESTO DI TRADURRE:' : `IL PAROLIERE ${nameOf(snap, r.wordmasterId).toLocaleUpperCase()} CI CHIEDE DI TRADURRE:`;
  return <Card><Heading eyebrow={`MANCHE ${r.number} / ${snap.roundCount || snap.totalRounds || 3}`} title={title} subtitle={subtitle} /><View style={s.prompt}><Text style={s.promptLabel}>{promptRequest}</Text><Text style={s.promptText}>{r.prompt}</Text></View>
    {phase === 'initial-choices' && !master && me?.miniGameWon && <Notice color={C.green}>Vantaggio conquistato! Il tuo regalo sarà disponibile quando potrai cambiare risposta.</Notice>}
    {canUseGift && <Pressable accessibilityRole="button" accessibilityLabel="Usa il regalo per eliminare una risposta sicuramente sbagliata" disabled={game.busy} onPress={() => game.action('use-hint', {})} style={({ pressed }) => [s.miniGameGift, { backgroundColor: C.gift, borderColor: C.giftBorder }, pressed && s.pressed, game.busy && s.disabled]}><View style={[s.miniGameGiftIcon, { backgroundColor: C.giftIcon }]}><MaterialCommunityIcons name="gift-outline" size={22} color={C.purple} /></View><View style={{ flex: 1, minWidth: 0 }}><Text style={s.miniGameGiftTitle}>Apri il tuo regalo</Text><Text style={s.miniGameGiftText}>Rivela una risposta sicuramente sbagliata</Text></View><MaterialCommunityIcons name="chevron-right" size={22} color={C.purple} /></Pressable>}
    {phase === 'final-choices' && !master && me?.hintUsed && hintedOptionId && <Notice color={C.yellow}>Il regalo ha rivelato una risposta sbagliata: è evidenziata in arancione e non puoi selezionarla.</Notice>}
    {r.options.map((o, i) => {
      const discarded = o.id === r.discardedOptionId;
      const hinted = !master && phase === 'final-choices' && o.id === hintedOptionId;
      const isCorrectKnown = master && known && o.text === known;
      const locked = !canChoose || discarded || hinted || (phase === 'discard' && isCorrectKnown);
      const chosenBy = r.initialChoices.filter(c => c.optionId === o.id).map(c => nameOf(snap, c.playerId));
      return <EliminableOption key={o.id} fxId={`${r.id}-${o.id}`} kind={master ? null : discarded ? 'discard' : hinted ? 'hint' : null}><Pressable accessibilityRole="radio" accessibilityState={{ checked: selection === o.id, disabled: !!locked }} disabled={!!locked} onPress={() => { setSelected(o.id); void playUiSound('tap'); }} style={[s.option, selection === o.id && s.optionSelected, discarded && s.optionDiscarded, hinted && { backgroundColor: C.hint, borderColor: C.hintBorder, borderWidth: 2 }, isCorrectKnown && s.optionCorrectKnown]}><View style={[s.optionLetter, hinted && { backgroundColor: C.hintLetter }]}><Text style={[s.optionLetterText, hinted && { color: C.hintText }]}>{String.fromCharCode(65 + i)}</Text></View><View style={{ flex: 1, minWidth: 0 }}><Text style={[s.optionText, discarded && s.strike, hinted && { color: C.hintText }]}>{formatOption(o.text)}</Text>{chosenBy.length > 0 && <Text style={[s.optionMeta, hinted && { color: C.hintText }]}>Scelta iniziale: {chosenBy.join(', ')}</Text>}{discarded && <Text style={s.optionMeta}>Scartata</Text>}{hinted && <Text style={[s.optionHintedLabel, { color: C.hintLabel }]}>REGALO · SICURAMENTE SBAGLIATA</Text>}{isCorrectKnown && <Text style={s.optionMeta}>La tua risposta corretta</Text>}</View>{selection === o.id && <MaterialCommunityIcons name="check-circle" size={22} color={C.purple} />}</Pressable></EliminableOption>;
    })}
    {phase === 'discard' && master && !known && <Notice color={C.yellow}>La soluzione non è disponibile su questo dispositivo. Ricorda quale hai indicato: il server impedirà di scartarla.</Notice>}
    {phase === 'initial-choices' && !master && !done && <Button title="Invia la scelta" disabled={!selection || game.busy} onPress={() => game.action('initial-choice', { optionId: selection })} />}
    {phase === 'discard' && master && <Button title="Scarta questa parola" icon="close-circle-outline" disabled={!selection || game.busy} onPress={() => game.action('discard', { optionId: selection })} />}
    {phase === 'final-choices' && !master && !finalDone && <Button title="Conferma scelta" icon="check-circle-outline" disabled={!selection || selection === r.discardedOptionId || selection === hintedOptionId || game.busy} onPress={() => game.action('confirm', { optionId: selection })} />}
    {((phase === 'initial-choices' && (master || done)) || (phase === 'discard' && !master) || (phase === 'final-choices' && (master || finalDone))) && <Notice>In attesa degli altri giocatori…</Notice>}
  </Card>;
}

function RoundResult({ game, snap }) {
  const r = snap.round.result;
  if (!r) return <Notice>Caricamento risultato…</Notice>;
  const correct = optionOf(r, r.correctOptionId);
  const saved = game.memo.some(w => w.prompt === r.prompt && w.text === correct);
  const myGuess = r.guesses.find(guess => guess.playerId === snap.me);
  const myFinalAnswer = myGuess ? optionOf(r, myGuess.finalOptionId) : null;
  const roundFeedback = myGuess ? { kind: myGuess.correct ? 'correct' : 'wrong', key: `${snap.round.id}-${r.number}` } : null;
  return <>
    <MiniGameFeedbackFrame theme={C} feedback={roundFeedback} radius={8}><Card>
      <Heading eyebrow={`MANCHE ${r.number} COMPLETATA`} title="La risposta era…" subtitle="Ecco come sono andate le scelte." />
      <Text style={s.resultPrompt}>Parola da tradurre: {r.prompt}</Text>
      <View style={[s.resultAnswerCard, s.resultCorrectCard]}>
        <View style={s.resultAnswerHeading}>
          <View style={[s.resultAnswerIcon, s.resultCorrectIcon]}><MaterialCommunityIcons name="check" size={17} color={C.success} /></View>
          <Text style={[s.resultAnswerLabel, { color: C.success }]}>RISPOSTA CORRETTA</Text>
        </View>
        <Text style={s.resultAnswerText}>{formatOption(correct)} ✨</Text>
        {!!r.sense && <Text style={s.resultAnswerDescription}>{r.sense}</Text>}
      </View>
      {myGuess && !myGuess.correct && <View style={[s.resultAnswerCard, s.resultWrongCard]}>
        <View style={s.resultAnswerHeading}>
          <View style={[s.resultAnswerIcon, s.resultWrongIcon]}><MaterialCommunityIcons name="close" size={17} color={C.errorInk} /></View>
          <Text style={[s.resultAnswerLabel, { color: C.errorInk }]}>LA TUA RISPOSTA</Text>
        </View>
        <Text style={s.resultAnswerText}>{formatOption(myFinalAnswer)}</Text>
      </View>}
      {r.guesses.map(g => <View key={g.playerId} style={s.resultRow}><View style={s.resultCopy}><View style={s.resultNameRow}><Text style={s.playerName}>{nameOf(snap, g.playerId)}</Text>{g.playerId === snap.me && <View style={s.youBadge}><Text style={s.youBadgeText}>(tu)</Text></View>}</View><Text style={s.body}>{formatOption(optionOf(r, g.initialOptionId))} → {formatOption(optionOf(r, g.finalOptionId))} · {g.changed ? 'cambiata' : 'invariata'} · {g.correct ? 'corretta' : 'errata'}</Text></View><Text style={s.points}>+{g.points}</Text></View>)}
      <View style={s.resultRow}><View style={[s.resultNameRow, s.resultCopy]}><Text style={s.playerName}>{nameOf(snap, r.wordmasterId)} · paroliere</Text>{r.wordmasterId === snap.me && <View style={s.youBadge}><Text style={s.youBadgeText}>(tu)</Text></View>}</View><Text style={s.points}>+{r.wordmasterPoints}</Text></View>
      <Button kind="secondary" icon="bookmark-outline" title={saved ? 'Salvata nel memo' : 'Salva nel memo'} disabled={saved} onPress={() => game.saveWord(r)} />
    </Card></MiniGameFeedbackFrame>
    <Scoreboard snap={snap} />
    <Card>{snap.hostId === snap.me ? <Button title={r.number === (snap.roundCount || snap.totalRounds || 3) ? 'Mostra la classifica' : 'Prossima manche'} icon="arrow-right" disabled={game.busy} onPress={() => game.action('advance')} /> : <Notice>Il creatore farà avanzare la partita.</Notice>}</Card>
  </>;
}
function Scoreboard({ snap }) { return <Card><Text style={s.sectionTitle}>Punteggi</Text>{snap.players.map(p => <View key={p.id} style={s.scoreRow}><Text style={s.playerName}>{p.nickname}{p.id === snap.me ? ' (tu)' : ''}</Text><Text style={s.score}>{p.score} pt</Text></View>)}</Card>; }
function Waiting({ game, snap }) {
  const [copied, setCopied] = useState(false);
  const isHost = snap.hostId === snap.me;
  return <>
    <Card>
      <Heading eyebrow="LA TUA LOBBY" title="Raduna la squadra" subtitle={`${snap.roundCount || snap.totalRounds || 3} manche · Invita amici o aggiungi bot: si parte in tre.`} />
      <View style={s.codeBox}><View><Text style={s.promptLabel}>CODICE LOBBY</Text><Text selectable style={s.code}>{snap.code}</Text></View><Button kind="secondary" icon="content-copy" title={copied ? 'Copiato' : 'Copia'} onPress={async () => { try { await Clipboard.setStringAsync(snap.code); setCopied(true); } catch { game.setError('Copia non disponibile: seleziona il codice manualmente.'); } }} /></View>
    </Card>
    <Card>
      <View style={s.rowBetween}><Text style={s.sectionTitle}>La squadra</Text><Text style={s.count}>{snap.players.length} / 3</Text></View>
      {[0, 1, 2].map(index => {
        const player = snap.players[index];
        const difficultyLabel = BOT_DIFFICULTIES.find(level => level.value === player?.botDifficulty)?.label || 'Medio';
        return <View key={index} style={[s.playerRow, player?.isBot && isHost && { alignItems: 'flex-start' }]}>
          <View style={[s.avatar, !player && { backgroundColor: C.divider }]}><Text style={s.avatarText}>{player ? player.isBot ? '🤖' : player.nickname.slice(0, 1).toUpperCase() : '+'}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.playerName}>{player ? player.nickname : 'Posto libero'}</Text>
            <Text style={s.helper}>{player ? player.isBot ? `Bot · ${difficultyLabel}` : `${player.id === snap.hostId ? 'Creatore' : 'Giocatore'}${player.id === snap.me ? ' · tu' : ''}` : 'In attesa di un amico'}</Text>
            {player?.isBot && isHost && <View accessibilityRole="radiogroup" accessibilityLabel={`Difficoltà di ${player.nickname}`} style={s.botDifficultyOptions}>{BOT_DIFFICULTIES.map(level => {
              const selected = player.botDifficulty === level.value;
              return <Pressable key={level.value} accessibilityRole="radio" accessibilityLabel={`${level.label} per ${player.nickname}`} accessibilityState={{ checked: selected, disabled: game.busy }} disabled={game.busy} onPress={() => game.action('set-bot-difficulty', { playerId: player.id, difficulty: level.value })} style={[s.botDifficultyOption, selected && s.botDifficultyOptionSelected]}><MaterialCommunityIcons name={level.icon} size={15} color={selected ? C.white : C.muted} /><Text style={[s.botDifficultyText, selected && s.botDifficultyTextSelected]}>{level.label}</Text></Pressable>;
            })}</View>}
          </View>
          {player?.isBot && isHost ? <Pressable accessibilityRole="button" accessibilityLabel={`Rimuovi ${player.nickname} dalla squadra`} disabled={game.busy} onPress={() => game.action('remove-bot', { playerId: player.id })} style={s.botRemoveButton}><MaterialCommunityIcons name="trash-can-outline" size={19} color={C.errorInk} /></Pressable> : player && <MaterialCommunityIcons name="check-circle" size={21} color={C.success} />}
        </View>;
      })}
      {isHost && <Button kind="secondary" title="Aggiungi bot" icon="robot-outline" disabled={snap.players.length >= 3 || game.busy} onPress={() => game.action('add-bot')} />}
      {isHost ? <Button title="Inizia la partita" icon="play" disabled={snap.players.length !== 3 || game.busy} onPress={() => game.action('start')} /> : <Notice>Il creatore avvierà la partita quando sarete in tre.</Notice>}
    </Card>
    {snap.lastEvent?.type === 'game_aborted' && <Notice color={C.yellow}>{snap.lastEvent.nickname} è uscito: partita interrotta e punteggi azzerati.</Notice>}
  </>;
}
function TieBreak({ game, snap }) {
  const tie = snap.tieBreak;
  const [seconds, setSeconds] = useState(tie?.remainingSeconds || 0);
  const [fxFeedback, setFxFeedback] = useState(null);
  const myScore = tie?.scores.find(entry => entry.playerId === snap.me)?.score;
  const settleRef = useRef(null);
  const lastScore = useRef({ number: tie?.number, score: myScore });
  useEffect(() => {
    const last = lastScore.current;
    if (tie && last.number === tie.number && myScore !== undefined && last.score !== undefined && myScore !== last.score) {
      const points = myScore - last.score;
      setFxFeedback({ kind: points > 0 ? 'correct' : 'wrong', points, key: Date.now() });
      settleRef.current?.(points > 0);
    }
    lastScore.current = { number: tie?.number, score: myScore };
  }, [tie?.number, myScore]);
  useEffect(() => {
    if (!tie) return undefined;
    const update = () => setSeconds(Math.max(0, Math.ceil((tie.endsAt - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [tie?.endsAt, tie?.number]);
  const [answeredIds, setAnsweredIds] = useState({});
  const answerQueue = useRef(Promise.resolve());
  const generation = useRef(0);
  const flying = useRef(false);
  const answerRef = useRef(null);
  const { width: windowWidth } = useWindowDimensions();
  const swipe = useSwipeCard({ onSwipe: choice => answerRef.current?.(choice), enabled: !!tie?.card, screenWidth: windowWidth });
  useEffect(() => { generation.current += 1; setAnsweredIds({}); }, [tie?.number]);
  if (!tie) return <Notice>Prepariamo lo spareggio…</Notice>;
  const participant = tie.participantIds.includes(snap.me);
  // Cards already answered are skipped locally, so the next one appears without waiting for the server.
  const currentCard = [tie.card, ...(tie.upcoming || [])].filter(Boolean).find(card => !answeredIds[card.id]) || null;
  // The card stays until the server confirms the points, then the feedback plays and it flies out quickly.
  const answer = correct => {
    const card = currentCard;
    if (!card || flying.current || seconds <= 0) return;
    flying.current = true;
    const gen = generation.current;
    let timer = null;
    const settle = isRight => {
      if (settleRef.current !== settle) return;
      settleRef.current = null;
      clearTimeout(timer);
      swipe.flyOut(correct, isRight ? 80 : 180, () => {
        setAnsweredIds(previous => ({ ...previous, [card.id]: true }));
        swipe.reset();
        flying.current = false;
      }, 130);
    };
    settleRef.current = settle;
    timer = setTimeout(() => settle(true), 1500);
    answerQueue.current = answerQueue.current.then(async () => {
      if (gen !== generation.current) return;
      const ok = await game.action('tie-break-answer', { cardId: card.id, correct });
      if (!ok && gen === generation.current && settleRef.current === settle) {
        settleRef.current = null;
        clearTimeout(timer);
        swipe.reset();
        flying.current = false;
      }
    });
  };
  answerRef.current = answer;
  return <>
    <MiniGameIntro
      theme={C}
      eyebrow={`SPAREGGIO · SFIDA ${tie.number}`}
      title="Si decide tutto qui"
      subtitle={participant ? 'Valuta ogni traduzione: +1 se corretta, −2 se sbagliata. Vince chi ha più punti allo scadere.' : `I giocatori in parità si sfidano. Segui i punteggi di ${tie.scores.map(entry => entry.nickname).join(' e ')}.`}
      rules={[
        { value: '+1', label: 'se indovini' },
        { value: '−2', label: 'se sbagli', negative: true },
        { value: '60s', label: 'per decidere' },
      ]}
    />
    <Card>
      <View style={s.rowBetween}>
        <Text style={s.eyebrow}>PUNTEGGI LIVE</Text>
        <MiniGameTimer theme={C} seconds={seconds} />
      </View>
      <TieBreakRace theme={C} scores={tie.scores} me={snap.me} seconds={seconds} />
    </Card>
    {participant && tie.card ? !currentCard ? <Notice>Carico la prossima carta…</Notice> : <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <MiniGameQuestionCard theme={C} fast feedback={fxFeedback} gestureProps={swipe.gestureProps} animatedStyle={swipe.animatedStyle} card={{ ...currentCard, option: formatOption(currentCard.option) }} />
      <Text style={{ color: C.muted, fontSize: 12, textAlign: 'center', fontWeight: '600', minHeight: 24, paddingTop: 5 }}>Scegli Sì o No</Text>
      <MiniGameAnswerButtons theme={C} onAnswer={answer} disabled={seconds <= 0} />
    </View> : participant ? <Notice>Carte completate: attendi la fine del tempo.</Notice> : <Notice>Lo spareggio è in corso: i tuoi punti non cambiano.</Notice>}
  </>;
}
function GameResult({ game, snap }) {
  const tieBreakScoreOf = playerId => snap.tieBreakResult?.scores.find(entry => entry.playerId === playerId)?.score;
  const tieBreakScore = tieBreakScoreOf(snap.tieBreakWinnerId);
  const seen = new Set();
  const gameWords = [
    ...snap.results.map(r => ({ prompt: r.prompt, text: formatOption(optionOf(r, r.correctOptionId)), label: `Manche ${r.number}` })),
    ...(snap.tieBreakResult?.wordsByPlayer?.[snap.me] || []).map(word => ({ prompt: word.prompt, text: word.text, label: 'Spareggio' })),
  ].map((word, index) => ({ ...word, key: `${index}-${word.prompt}` })).filter(word => {
    const id = `${word.prompt}\u0000${word.text}`.toLocaleLowerCase();
    return seen.has(id) ? false : (seen.add(id), true);
  });
  const iAmChampion = (snap.ranking || []).some(player => player.playerId === snap.me && player.rank === 1);
  return <>
    {iAmChampion && <ChampionCelebration height={520} subtitle={snap.tieBreakResult ? 'Hai vinto anche lo spareggio!' : 'Primo in classifica'} />}
    <Card>
      <Heading eyebrow="PARTITA COMPLETATA" title="La classifica! 🏆" subtitle={`${snap.roundCount || snap.totalRounds || 3} manche, tante parole. Ecco il podio.`} />
      {(snap.ranking || []).map(player => <View key={player.playerId} style={s.rankRow}>
        <Text style={s.rank}>#{player.rank}</Text>
        <Text style={[s.playerName, { flex: 1 }]}>{nameOf(snap, player.playerId)}{player.playerId === snap.me ? ' (tu)' : ''}</Text>
        <Text style={s.score}>{player.score} pt{tieBreakScoreOf(player.playerId) !== undefined ? ` (${tieBreakScoreOf(player.playerId)})` : ''}</Text>
      </View>)}
      {snap.ranking && new Set(snap.ranking.map(player => player.rank)).size < snap.ranking.length && <Text style={s.helper}>A pari punti corrisponde la stessa posizione.</Text>}
    </Card>
    {snap.tieBreakResult && <Notice color={C.green}>{nameOf(snap, snap.tieBreakWinnerId)} vince lo spareggio con {tieBreakScore ?? 0} punti e si aggiudica il primo posto!</Notice>}
    <Card><Text style={s.sectionTitle}>Parole della partita</Text><ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>{gameWords.map(word => <View key={word.key} style={s.resultRow}><View style={{ flex: 1 }}><Text style={s.playerName}>{word.prompt} → {word.text}</Text><Text style={s.helper}>{word.label}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Salva ${word.prompt} nel memo`} onPress={() => game.saveWord({ prompt: word.prompt, text: word.text })} style={s.iconButton}><MaterialCommunityIcons name={game.memo.some(w => w.prompt === word.prompt && w.text === word.text) ? 'bookmark-check' : 'bookmark-plus-outline'} size={24} color={C.purple} /></Pressable></View>)}</ScrollView></Card>
    <Card>{snap.hostId === snap.me ? <Button title="Giochiamo ancora" icon="refresh" disabled={game.busy} onPress={() => game.action('rematch')} /> : <Notice>Il creatore può iniziare una rivincita nella stessa lobby.</Notice>}</Card>
  </>;
}

function Game({ game, theme }) {
  const [startedMiniGameRoundId, setStartedMiniGameRoundId] = useState(null);
  const [continuedMiniGameRoundId, setContinuedMiniGameRoundId] = useState(null);
  const [skippedMiniGameRoundId, setSkippedMiniGameRoundId] = useState(null);
  const snap = game.snapshot;
  const roundId = snap?.round?.id;
  const roundWordmasterId = snap?.round?.wordmasterId;
  const phase = snap?.phase;
  const playerId = snap?.me;
  useEffect(() => {
    if (phase === 'setup' && roundId && roundWordmasterId !== playerId) {
      setStartedMiniGameRoundId(current => current === roundId ? current : roundId);
    }
  }, [phase, playerId, roundId, roundWordmasterId]);
  if (!snap) return <Card><ActivityIndicator color={C.purple} /><Text style={[s.body, { textAlign: 'center', marginTop: 12 }]}>Riconnessione alla lobby…</Text><Button kind="secondary" title="Riprova" onPress={game.refresh} /><Button kind="light" title="Rimuovi sessione locale" onPress={() => game.forget('Sessione rimossa da questo dispositivo. Il posto nella lobby potrebbe rimanere occupato fino alla scadenza.')} /></Card>;
  if (snap.phase === 'waiting') return <Waiting game={game} snap={snap} />;
  if (snap.phase === 'tie-break') return <TieBreak game={game} snap={snap} />;
  if (!snap.round) return <Notice>Aggiornamento della manche in corso…</Notice>;
  const wordmasterIsBot = snap.players.find(player => player.id === snap.round.wordmasterId)?.isBot;
  const hasActiveMiniGame = snap.round.wordmasterId !== snap.me
    && startedMiniGameRoundId === snap.round.id
    && continuedMiniGameRoundId !== snap.round.id
    && skippedMiniGameRoundId !== snap.round.id;
  const miniGameProps = {
    theme,
    memoWords: game.memo,
    onSaveWord: game.saveWord,
    onGameComplete: won => { if (won) game.action('mini-game-win', {}); },
  };
  if (snap.phase === 'setup') {
    if (snap.round.wordmasterId === snap.me) return <Setup key={snap.round.id} game={game} snap={snap} />;
    if (skippedMiniGameRoundId === snap.round.id) return <Card><Heading eyebrow={`MANCHE ${snap.round.number}`} title="In attesa del paroliere" subtitle="Hai saltato la sfida e rinunciato al vantaggio di questa manche." /><Notice>Quando il paroliere avrà terminato, potrai scegliere la tua risposta.</Notice></Card>;
    return <MiniGameScreen
      key={snap.round.id}
      snapshot={snap}
      {...miniGameProps}
      singleAttemptOnly={wordmasterIsBot}
      onContinue={wordmasterIsBot ? () => setContinuedMiniGameRoundId(snap.round.id) : undefined}
      onSkip={() => setSkippedMiniGameRoundId(snap.round.id)}
    />;
  }
  if (hasActiveMiniGame) return <MiniGameScreen
    key={snap.round.id}
    snapshot={snap}
    {...miniGameProps}
    singleAttemptOnly
    preparerFinished
    onContinue={() => setContinuedMiniGameRoundId(snap.round.id)}
    onSkip={() => setSkippedMiniGameRoundId(snap.round.id)}
  />;
  if (snap.phase === 'game-result') return <GameResult game={game} snap={snap} />;
  if (snap.phase === 'round-result') return <RoundResult game={game} snap={snap} />;
  if (['initial-choices', 'discard', 'final-choices'].includes(snap.phase)) {
    if (wordmasterIsBot && snap.round.wordmasterId !== snap.me && continuedMiniGameRoundId !== snap.round.id && skippedMiniGameRoundId !== snap.round.id) {
      return <MiniGameScreen
        key={snap.round.id}
        snapshot={snap}
        {...miniGameProps}
        singleAttemptOnly
        onContinue={() => setContinuedMiniGameRoundId(snap.round.id)}
        onSkip={() => setSkippedMiniGameRoundId(snap.round.id)}
      />;
    }
    return <Choices key={`${snap.round.id}-${snap.phase}`} game={game} snap={snap} />;
  }
  return <Notice>Stato della partita non riconosciuto. Riprova ad aggiornare.</Notice>;
}

function AppContent({ onCoffeeThanks }) {
  const game = useGame();
  const { nickname: savedNickname } = usePlayerNickname();
  const { width: windowWidth } = useWindowDimensions();
  const compactHeader = windowWidth < 430;
  const audioPlayer = useAudioPlayer(null);
  const [page, setPage] = useState('home');
  const [exit, setExit] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [coffeeCount, setCoffeeCount] = useState(0);
  const [nicknameModalOpen, setNicknameModalOpen] = useState(false);
  const [editingNickname, setEditingNickname] = useState('');
  const [profileError, setProfileError] = useState('');
  const lastSoundEvent = useRef(null);
  const scrollView = useRef(null);
  useEffect(() => { void attachSoundPlayer(audioPlayer); }, [audioPlayer]);
  useEffect(() => {
    AsyncStorage.getItem('inglisc:dark-mode').then(value => {
      const savedDarkMode = value === 'true';
      C = savedDarkMode ? DARK : LIGHT;
      s = buildStyles();
      setDarkMode(savedDarkMode);
      setThemeReady(true);
    }).catch(() => {
      C = LIGHT;
      s = buildStyles();
      setThemeReady(true);
    });
  }, []);
  useEffect(() => { if (!game.session) setExit(false); }, [game.session]);
  const activePage = game.session && page === 'home' ? 'game' : page;
  const snapshot = game.snapshot;
  const screenKey = `${activePage}:${activePage === 'game' ? (snapshot?.round?.id || snapshot?.phase || 'loading') : ''}`;
  useEffect(() => { const reset = () => scrollView.current?.scrollTo({ y: 0, animated: false }); reset(); const id = setTimeout(reset, 60); return () => clearTimeout(id); }, [screenKey]);
  useEffect(() => {
    if (!snapshot) return;
    const eventKey = `${snapshot.code}:${snapshot.phase}:${snapshot.round?.id || ''}`;
    if (lastSoundEvent.current === null) { lastSoundEvent.current = eventKey; return; }
    if (eventKey === lastSoundEvent.current) return;
    lastSoundEvent.current = eventKey;
    if (snapshot.phase === 'round-result') void playUiSound('success');
    else if (snapshot.phase === 'game-result') void playUiSound('reveal');
  }, [snapshot]);
  const back = () => { if (exit) setExit(false); else if (activePage === 'game') setExit(true); else if (page === 'flashcards') setPage('memo'); else if (page !== 'home') setPage('home'); else return false; return true; };
  useEffect(() => { const sub = BackHandler.addEventListener('hardwareBackPress', back); return () => sub.remove(); });
  return <SafeAreaView style={s.safe}><LinearGradient pointerEvents="none" colors={darkMode ? ['#242238', '#171720', '#192626'] : ['#EEEFFC', '#F8F9F6', '#EAF3EF']} style={StyleSheet.absoluteFill} /><StatusBar style={darkMode ? 'light' : 'dark'} /><Modal transparent visible={game.serverWaking} animationType="fade" statusBarTranslucent onRequestClose={() => {}}><View style={s.wakeBackdrop}><View accessibilityRole="progressbar" accessibilityLabel="Attendo la connessione al server" style={s.wakeSpinner}><ActivityIndicator size="large" color={C.purple} /></View></View></Modal><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView ref={scrollView} keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>
    <View style={s.nav}>
      <Pressable accessibilityRole="button" accessibilityLabel={activePage === 'home' ? 'InGliSc home' : 'Indietro'} onPress={back} style={s.brand}>
        <View style={s.brandMark}><Text style={s.brandMarkText}><Text style={{ color: C.heroAccent }}>i</Text><Text style={{ color: C.onPrimary }}>.</Text></Text></View>
        {!compactHeader && <Text style={s.brandText}>InGliSc<Text style={{ color: C.purple }}>!</Text></Text>}
      </Pressable>
      {savedNickname ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Profilo: ${savedNickname}`} onPress={() => { setEditingNickname(savedNickname); setProfileError(''); setNicknameModalOpen(true); }}>
          <LinearGradient 
            colors={[C.primary, C.purple]} 
            start={{ x: 0, y: 0 }} 
            end={{ x: 1, y: 1 }} 
            style={s.nicknameDisplay}
          >
            <MaterialCommunityIcons name="account-circle" size={24} color={C.onPrimary} />
            <Text style={s.nicknameText}>{savedNickname}</Text>
          </LinearGradient>
        </Pressable>
      ) : null}
      <View style={[s.navRight, compactHeader && s.navRightCompact]}>
        <View accessibilityLabel={`${game.activeUsers} utenti attivi`} style={[s.activeBadge, compactHeader && s.activeBadgeCompact]}><View style={s.onlineDot} /><Text style={s.activeText}>{game.activeUsers}</Text></View>
        <Pressable accessibilityRole="switch" accessibilityLabel={soundEnabled ? 'Disattiva suoni' : 'Attiva suoni'} accessibilityState={{ checked: soundEnabled }} onPress={() => { const next = !soundEnabled; setSoundEnabled(next); setSoundEffectsEnabled(next); if (next) void playUiSound('tap'); }} style={[s.navButton, compactHeader && s.navButtonCompact]}><MaterialCommunityIcons name={soundEnabled ? 'volume-high' : 'volume-off'} size={21} color={C.purple} /></Pressable>
        <Pressable accessibilityRole="switch" accessibilityLabel={darkMode ? 'Attiva modalità chiara' : 'Attiva modalità scura'} accessibilityState={{ checked: darkMode }} disabled={!themeReady} onPress={() => { const next = !darkMode; C = next ? DARK : LIGHT; s = buildStyles(); setDarkMode(next); AsyncStorage.setItem('inglisc:dark-mode', String(next)).catch(() => {}); void playUiSound('tap'); }} style={[s.navButton, compactHeader && s.navButtonCompact, !themeReady && s.disabled]}><MaterialCommunityIcons name={darkMode ? 'white-balance-sunny' : 'weather-night'} size={21} color={C.purple} /></Pressable>
        {activePage === 'game' && <Pressable accessibilityRole="button" accessibilityLabel="Memo parole" onPress={() => { void playUiSound('tap'); setPage('memo'); }} style={[s.navButton, compactHeader && s.navButtonCompact]}><MaterialCommunityIcons name="bookmark-outline" size={20} color={C.purple} />{!compactHeader && <Text style={s.navText}>Memo</Text>}</Pressable>}
        {activePage !== 'home' && <Pressable accessibilityRole="button" accessibilityLabel={activePage === 'game' ? 'Esci dalla lobby' : 'Indietro'} onPress={back} style={[s.navButton, compactHeader && s.navButtonCompact]}><MaterialCommunityIcons name={activePage === 'game' ? 'exit-to-app' : 'arrow-left'} size={20} color={C.purple} />{!compactHeader && <Text style={s.navText}>{activePage === 'game' ? 'Esci' : 'Indietro'}</Text>}</Pressable>}
      </View>
    </View>
    {!!game.error && <View style={s.error}><Text accessibilityLiveRegion="polite" style={s.errorText}>{game.error}</Text>{game.session && <Pressable accessibilityRole="button" onPress={game.refresh}><Text style={s.errorLink}>Riprova aggiornamento</Text></Pressable>}</View>}
    {exit && game.session && <Card style={{ backgroundColor: C.coral }}><Text style={s.sectionTitle}>Esci dalla lobby</Text><Text style={s.body}>Interrompe il gioco per tutti e azzera i punteggi.</Text><Button title="Esci" icon="exit-to-app" disabled={game.busy} onPress={async () => { if (await game.action('leave')) { setExit(false); setPage('home'); } }} /><Button kind="secondary" title="Resta" onPress={() => setExit(false)} /></Card>}
    <Modal transparent visible={nicknameModalOpen} animationType="slide" statusBarTranslucent onRequestClose={() => setNicknameModalOpen(false)}>
      <View style={s.nicknameModalBackdrop}>
        <Pressable style={{ flex: 1 }} onPress={() => setNicknameModalOpen(false)} />
        <View style={s.nicknameModalContainer}>
          <LinearGradient colors={[C.primary, C.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.nicknameModalHeader}>
            <View style={s.nicknameModalHandle} />
            <View style={s.nicknameModalTitleRow}>
              <View style={s.nicknameModalIcon}>
                <MaterialCommunityIcons name="account-multiple-check" size={26} color={C.onPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.nicknameModalTitle}>Profilo</Text>
                <Text style={s.nicknameModalSubtitle}>Gestisci il tuo nickname e memo</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => setNicknameModalOpen(false)} style={s.nicknameModalCloseBtn}>
                <MaterialCommunityIcons name="close" size={24} color={C.onPrimary} />
              </Pressable>
            </View>
          </LinearGradient>
          <ScrollView style={s.nicknameModalContent} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            <View style={s.nicknameModalBody}>
              <View style={s.nicknameModalInputContainer}>
                <MaterialCommunityIcons name="pencil-circle" size={18} color={C.purple} />
                <TextInput 
                  placeholder="Scegli un nickname..." 
                  placeholderTextColor={C.placeholder}
                  value={editingNickname} 
                  onChangeText={setEditingNickname}
                  maxLength={30} 
                  autoCapitalize="words"
                  accessibilityLabel="Nickname"
                  style={s.nicknameModalInput}
                />
                <Text style={s.nicknameModalCharCount}>{editingNickname.length}/30</Text>
              </View>

              <View style={s.nicknameModalButtonGroup}>
                <Button 
                  title="Salva" 
                  icon="check-circle-outline" 
                  disabled={!editingNickname.trim() || editingNickname === savedNickname} 
                  onPress={async () => { 
                    const normalized = editingNickname.trim(); 
                    if (normalized && normalized !== savedNickname) { 
                      await SessionManager.saveNickname(normalized); 
                      setNicknameModalOpen(false); 
                    } 
                  }} 
                />
                <Button 
                  kind="secondary" 
                  title="Cancella Dati" 
                  icon="trash-can-outline" 
                  onPress={async () => { 
                    setProfileError('');
                    try {
                      if (!await game.clearMemo()) {
                        setProfileError('Non è stato possibile cancellare le parole salvate. Riprova.');
                        return;
                      }
                      await SessionManager.clearSession();
                      setNicknameModalOpen(false);
                      setEditingNickname('');
                    } catch (error) {
                      console.error('Errore cancellazione dati profilo:', error);
                      setProfileError('Non è stato possibile cancellare tutti i dati. Riprova.');
                    }
                  }} 
                />
              </View>
              {!!profileError && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.errorText}>{profileError}</Text>}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
    {!game.ready || !themeReady ? <ActivityIndicator size="large" color={C.purple} /> : <ScreenEntrance key={screenKey}>{activePage === 'home' ? <Home game={game} open={setPage} onCoffeeThanks={onCoffeeThanks} savedNickname={savedNickname} /> : activePage === 'rules' ? <Rules /> : activePage === 'memo' ? <Memo game={game} onStart={() => setPage('flashcards')} /> : activePage === 'flashcards' ? <Flashcards words={game.memo} onOpenMemo={() => setPage('memo')} /> : <Game game={game} theme={C} />}</ScreenEntrance>}
    <View style={{ height: 28 }} />
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
export default function App() {
  const [coffeeThanks, setCoffeeThanks] = useState(null);
  const showCoffeeThanks = name => setCoffeeThanks({ name, key: Date.now() });
  return <SafeAreaProvider style={{ flex: 1 }}><AppContent onCoffeeThanks={showCoffeeThanks} />{coffeeThanks ? <CoffeeThanks key={coffeeThanks.key} name={coffeeThanks.name} onDone={() => setCoffeeThanks(null)} /> : null}</SafeAreaProvider>;
}

function buildStyles() {
  return StyleSheet.create({
    versionLabel: { color: C.muted, fontSize: 10, lineHeight: 14, textAlign: 'center', opacity: 0.75 },
    flashcardsPage: { gap: 18 },
    flashcardsProgressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    flashcardsProgressText: { color: C.ink, fontSize: 15, fontWeight: '900' },
    flashcardsProgressMuted: { color: C.muted, fontWeight: '700' },
    flashcardsProgressLabel: { color: C.purple, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
    flashcardsTrack: { height: 7, overflow: 'hidden', borderRadius: 4, backgroundColor: C.pale },
    flashcardsTrackFill: { height: '100%', borderRadius: 4, backgroundColor: C.primary },
    flashcardStage: { width: '100%', maxWidth: 520, height: 340, alignSelf: 'center' },
    flashcardStageCard: { flex: 1, width: '100%' },
    flashcardGhost: { position: 'absolute', left: 0, right: 0, height: 340, borderRadius: 24, backgroundColor: C.pale, borderWidth: 1, borderColor: C.edge },
    flashcardStamp: { position: 'absolute', top: 22, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, borderWidth: 3, backgroundColor: 'rgba(255,255,255,0.92)' },
    flashcardStampKnown: { left: 18, borderColor: '#1E7B4B', transform: [{ rotate: '-10deg' }] },
    flashcardStampReview: { right: 18, borderColor: '#B3261E', transform: [{ rotate: '10deg' }] },
    flashcardStampText: { fontSize: 14, fontWeight: '900', letterSpacing: 1 },
    flashcardTouchStage: { touchAction: 'pan-y' },
    flashcardFace: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', borderRadius: 24, borderWidth: 1, padding: 24, justifyContent: 'space-between', backfaceVisibility: 'hidden', shadowColor: '#292543', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.15, shadowRadius: 18, elevation: 5 },
    flashcardFront: { backgroundColor: C.primary, borderColor: C.primary },
    flashcardBack: { backgroundColor: C.green, borderColor: C.dictionaryFoundBorder },
    flashcardFaceTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    flashcardTag: { borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 10, paddingVertical: 6 },
    flashcardTagText: { color: C.heroAccent, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
    flashcardTagBack: { borderRadius: 8, backgroundColor: C.white, paddingHorizontal: 10, paddingVertical: 6 },
    flashcardTagBackText: { color: C.success, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
    flashcardWord: { width: '100%', color: C.white, fontSize: 42, lineHeight: 50, fontWeight: '900', textAlign: 'center' },
    flashcardTranslation: { width: '100%', color: C.ink, fontSize: 40, lineHeight: 48, fontWeight: '900', textAlign: 'center' },
    flashcardHint: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
    flashcardHintText: { color: C.heroText, fontSize: 13, fontWeight: '700' },
    flashcardHintBack: { color: C.muted, fontSize: 13, lineHeight: 19, fontWeight: '700', textAlign: 'center' },
    flashcardsChoices: { flexDirection: 'row', gap: 10 },
    flashcardChoice: { flex: 1, minHeight: 58, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, paddingHorizontal: 9, borderRadius: 14 },
    flashcardChoiceReview: { backgroundColor: C.coral },
    flashcardChoiceKnown: { backgroundColor: C.green },
    flashcardChoiceText: { color: C.ink, fontSize: 14, fontWeight: '900', textAlign: 'center' },
    flashcardsInstruction: { minHeight: 22, color: C.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' },
    flashcardsEmptyIcon: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: C.pale },
    flashcardsSummary: { alignItems: 'center' },
    flashcardsSummaryIcon: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: C.green },
    flashcardsScoreRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 },
    flashcardsScore: { color: C.ink, fontSize: 44, lineHeight: 50, fontWeight: '900' },
    flashcardsScoreTotal: { color: C.muted, fontSize: 23, fontWeight: '700' },
    flashcardsMissed: { width: '100%', gap: 8, marginTop: 6 },
    flashcardsMissedRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, borderTopWidth: 1, borderColor: C.divider, paddingVertical: 9 },
    flashcardsMissedWord: { flex: 1, color: C.ink, fontSize: 14, fontWeight: '800' },
    flashcardsMissedTranslation: { flex: 1, color: C.muted, fontSize: 14, textAlign: 'right' },
    flashcardsActions: { width: '100%', gap: 8 },
    quickSurface: { borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', shadowColor: '#292543', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 2 },
    contactBackdrop: { flex: 1, backgroundColor: 'rgba(20, 19, 35, 0.6)' }, contactScroll: { flexGrow: 1, justifyContent: 'center', padding: 20 }, contactPanel: { width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: C.white, borderRadius: 22, padding: 24, gap: 18, borderWidth: 1, borderColor: C.edge }, contactTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, contactIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center' }, contactClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, contactHeading: { gap: 7 }, contactTitle: { color: C.ink, fontSize: 26, lineHeight: 32, fontWeight: '900' }, contactField: { gap: 8 }, contactInput: { minHeight: 150, paddingTop: 14 }, contactCount: { color: C.muted, fontSize: 12, textAlign: 'right' }, contactError: { color: C.errorInk, fontSize: 13, lineHeight: 19, fontWeight: '700' }, nicknameModalBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' }, nicknameModalContainer: { backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '85%', maxWidth: 500, alignSelf: 'center', width: '95%', overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 8 }, nicknameModalHeader: { paddingTop: 12, paddingHorizontal: 20, paddingBottom: 16, gap: 10 }, nicknameModalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.4)', alignSelf: 'center', marginBottom: 8 }, nicknameModalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, nicknameModalIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255, 255, 255, 0.15)', alignItems: 'center', justifyContent: 'center' }, nicknameModalTitle: { color: C.onPrimary, fontSize: 20, fontWeight: '900', marginBottom: 2 }, nicknameModalSubtitle: { color: 'rgba(255, 255, 255, 0.90)', fontSize: 13, fontWeight: '500' }, nicknameModalCloseBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }, nicknameModalContent: { flexGrow: 0, flexShrink: 1, paddingBottom: 8 }, nicknameModalBody: { padding: 18, gap: 14 }, nicknameModalInputContainer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: C.field, borderRadius: 14, borderWidth: 1, borderColor: C.border }, nicknameModalInput: { flex: 1, color: C.ink, fontSize: 15, fontWeight: '700', paddingVertical: 0 }, nicknameModalInputDisabled: { opacity: 0.6, color: C.muted }, nicknameModalCharCount: { color: C.muted, fontSize: 11, fontWeight: '700' }, nicknameModalButtonGroup: { gap: 10, marginTop: 4 },
    coffeeToast: { position: 'absolute', bottom: 24, left: 16, right: 16, alignSelf: 'center', maxWidth: 480, minHeight: 54, borderRadius: 16, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 12, elevation: 10, shadowColor: '#000000', shadowOpacity: .2, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, zIndex: 100 }, coffeeToastText: { color: C.white, fontSize: 15, fontWeight: '800', textAlign: 'center' },
    safe: { flex: 1, backgroundColor: C.cream }, wakeBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.12)', alignItems: 'center', justifyContent: 'center' }, wakeSpinner: { width: 68, height: 68, borderRadius: 18, backgroundColor: C.white, borderWidth: 1, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' }, container: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 24, gap: 16 },
    nav: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, brand: { flexDirection: 'row', alignItems: 'center', gap: 9 }, brandMark: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }, brandMarkText: { color: C.heroAccent, fontSize: 24, fontWeight: '900' }, brandText: { fontSize: 22, fontWeight: '900', color: C.ink, letterSpacing: -1 }, nicknameDisplay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, shadowColor: '#292543', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 10, elevation: 4 }, nicknameText: { color: C.onPrimary, fontSize: 14, fontWeight: '900', letterSpacing: 0.5 }, navRight: { flexDirection: 'row', gap: 4, alignItems: 'center' }, navRightCompact: { gap: 0 }, navButton: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 8 }, navButtonCompact: { minWidth: 40, paddingHorizontal: 4 }, navText: { color: C.purple, fontWeight: '700' }, activeBadge: { height: 32, minWidth: 48, borderRadius: 16, backgroundColor: C.pale, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 9 }, activeBadgeCompact: { height: 30, minWidth: 42, paddingHorizontal: 7 }, onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.success }, activeText: { color: C.ink, fontSize: 13, fontWeight: '900' },
    homeContent: { gap: 16 }, memoPage: { gap: 16 }, attributionLink: { color: C.purple, textDecorationLine: 'underline' }, hero: { backgroundColor: C.primary, borderRadius: 8, padding: 26, gap: 14, shadowColor: '#292543', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.16, shadowRadius: 16, elevation: 4 }, heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, heroTag: { color: C.heroTag, fontSize: 11, letterSpacing: 1.8, fontWeight: '900' }, heroSpark: { color: C.heroAccent, fontSize: 30 }, heroTitle: { color: 'white', fontSize: 36, lineHeight: 43, fontWeight: '900', letterSpacing: 0 }, heroText: { color: C.heroText, fontSize: 16, lineHeight: 24 }, heroPill: { alignSelf: 'flex-start', backgroundColor: C.yellow, borderRadius: 30, flexDirection: 'row', gap: 7, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 }, heroPillText: { color: C.ink, fontSize: 10, fontWeight: '900', letterSpacing: .5 },
    card: { backgroundColor: C.white, borderRadius: 8, padding: 22, gap: 14, borderWidth: 1, borderColor: C.edge, shadowColor: '#292543', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.07, shadowRadius: 14, elevation: 2 }, heading: { gap: 7 }, eyebrow: { color: C.purple, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 }, title: { color: C.ink, fontWeight: '900', fontSize: 27, lineHeight: 33, letterSpacing: 0 }, subtitle: { color: C.muted, fontSize: 15, lineHeight: 22 }, body: { color: C.muted, fontSize: 15, lineHeight: 22 }, sectionTitle: { color: C.ink, fontSize: 18, fontWeight: '800' },
    button: { minHeight: 50, borderRadius: 14, backgroundColor: C.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 8 }, buttonSecondary: { backgroundColor: C.pale }, buttonLight: { backgroundColor: 'transparent' }, buttonText: { color: 'white', fontWeight: '800', textAlign: 'center', fontSize: 15 }, buttonAlt: { color: C.purple }, disabled: { opacity: .43 }, pressed: { opacity: .75 },
    inputWrap: { gap: 7 }, label: { fontSize: 13, fontWeight: '800', color: C.ink }, input: { backgroundColor: C.field, borderColor: C.border, borderWidth: 1, borderRadius: 13, color: C.ink, fontSize: 16, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10 }, inputLocked: { backgroundColor: C.pale, borderColor: C.purple }, divider: { flexDirection: 'row', alignItems: 'center', gap: 10 }, line: { height: 1, backgroundColor: C.border, flex: 1 }, dividerText: { color: C.muted, fontSize: 10, letterSpacing: 1, fontWeight: '800' },
    quickGrid: { gap: 8 }, quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, quick: { flexGrow: 1, flexBasis: 140, backgroundColor: C.yellow, borderRadius: 22, padding: 20, minHeight: 130, justifyContent: 'space-between' }, quickDisabled: { opacity: .9 }, quickCentered: { justifyContent: 'center', gap: 14 }, quickIcon: { fontSize: 25, color: C.ink }, quickTitle: { fontSize: 16, fontWeight: '900', color: C.ink }, quickSub: { fontSize: 12, color: C.ink }, quickStatusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, quickStatus: { alignSelf: 'flex-start', borderRadius: 8, backgroundColor: C.yellow, color: C.ink, fontSize: 11, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 4 }, flashcardsButton: { minHeight: 104, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.pale }, flashcardsDisabled: { opacity: .78 }, flashcardsIconWrap: { width: 48, height: 48, borderRadius: 15, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }, flashcardsCopy: { flex: 1, gap: 4 }, flashcardsTitle: { color: C.ink, fontSize: 17, fontWeight: '900' }, flashcardsSubtitle: { color: C.muted, fontSize: 13, lineHeight: 19 }, flashcardsStatus: { alignSelf: 'flex-start', borderRadius: 8, backgroundColor: C.yellow, color: C.ink, fontSize: 11, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 4 }, coffeeThanksToast: { alignSelf: 'center', backgroundColor: C.coffee, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, marginTop: 8 }, coffeeThanksText: { color: C.coffeeInk, fontSize: 14, fontWeight: '900', textAlign: 'center' }, footnote: { color: C.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' }, footerSpacing: { marginTop: 8 },
    rulesPage: { gap: 18 }, rulesList: { gap: 14 }, notice: { borderRadius: 14, padding: 14 }, noticeText: { color: C.ink, fontSize: 14, lineHeight: 21, fontWeight: '600' }, scoreHint: { backgroundColor: C.pale, borderRadius: 14, padding: 12, gap: 8, marginTop: 4 }, rulesScoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }, rulesScoreDescription: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 }, rulesScoreLabel: { flexShrink: 1, color: C.ink, fontSize: 13, lineHeight: 19, fontWeight: '700' }, rulesScorePoints: { minWidth: 40, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5, textAlign: 'center', fontSize: 14, fontWeight: '900' }, rulesScorePositive: { backgroundColor: C.green, color: C.ink }, rulesScoreNeutral: { backgroundColor: C.yellow, color: C.ink }, rulesScoreZero: { backgroundColor: C.coral, color: C.errorInk }, error: { borderRadius: 16, padding: 16, backgroundColor: C.coral, gap: 8 }, errorText: { color: C.errorInk, lineHeight: 21, fontWeight: '600' }, errorLink: { color: C.errorInk, textDecorationLine: 'underline', fontWeight: '800' },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }, codeBox: { borderRadius: 18, backgroundColor: C.pale, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, code: { color: C.purple, fontSize: 30, fontWeight: '900', letterSpacing: 4 }, promptLabel: { color: C.purple, fontSize: 11, letterSpacing: 1, fontWeight: '900' }, count: { color: C.purple, fontWeight: '900' }, playerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: C.divider, paddingTop: 12 }, avatar: { width: 44, height: 44, borderRadius: 16, backgroundColor: C.pale, justifyContent: 'center', alignItems: 'center' }, avatarText: { color: C.purple, fontSize: 19, fontWeight: '900' }, playerName: { color: C.ink, fontWeight: '800', fontSize: 15 }, helper: { color: C.muted, fontSize: 13, lineHeight: 19 }, lobbyList: { gap: 8 }, lobbyItem: { borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.field, padding: 12, gap: 9 }, lobbyItemSelected: { borderColor: C.purple, backgroundColor: C.pale }, lobbyItemUnavailable: { opacity: .8 }, lobbyItemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }, lobbyMain: { flex: 1, gap: 4 }, lobbyCodeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }, lobbyCode: { color: C.ink, fontSize: 15, fontWeight: '900', letterSpacing: 2 }, lobbyCreator: { color: C.muted, fontSize: 12, fontWeight: '600' }, lobbyCount: { flexDirection: 'row', alignItems: 'center', gap: 3 }, lobbyParticipants: { color: C.ink, fontSize: 14, fontWeight: '900' }, lobbyStatus: { overflow: 'hidden', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, fontSize: 10, fontWeight: '800' }, lobbyStatusWaiting: { backgroundColor: C.green, color: C.ink }, lobbyStatusPlaying: { backgroundColor: C.yellow, color: C.ink }, lobbyStatusFull: { backgroundColor: C.subtle, color: C.muted }, lobbyDetails: { borderTopWidth: 1, borderColor: C.divider, paddingTop: 9, gap: 3 }, lobbyDetailsLabel: { color: C.muted, fontSize: 11, fontWeight: '800' }, lobbyDetailsNames: { color: C.ink, fontSize: 13, fontWeight: '700' }, lobbyUnavailableText: { color: C.muted, fontSize: 11, marginTop: 3 },
    setupRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' }, fakeOptionButton: { width: 42, height: 50, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }, fakeOptionButtonDisabled: { opacity: .38 }, fakeOptionEmoji: { fontSize: 21 }, radio: { width: 50, height: 50, borderRadius: 14, backgroundColor: C.subtle, alignItems: 'center', justifyContent: 'center' }, radioOn: { backgroundColor: C.primary }, prompt: { backgroundColor: C.yellow, borderRadius: 18, padding: 18, gap: 5 }, promptText: { fontSize: 25, fontWeight: '900', color: C.ink }, option: { minHeight: 62, padding: 12, borderWidth: 1, borderColor: C.border, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white }, optionSelected: { backgroundColor: C.pale, borderColor: C.purple, borderWidth: 2 }, optionCorrectKnown: { backgroundColor: C.dictionaryFound, borderColor: C.dictionaryFoundBorder, borderWidth: 2 }, optionDiscarded: { backgroundColor: C.discarded, opacity: .65 }, optionHinted: { backgroundColor: '#FFF0D8', borderColor: '#D99538', borderWidth: 2 }, optionHintedLetter: { backgroundColor: '#F3D19A' }, optionHintedText: { color: '#76501C' }, optionHintedLabel: { color: '#8C5A16', fontSize: 10, fontWeight: '900', letterSpacing: .5, marginTop: 4 }, miniGameGift: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: '#E8D8B7', backgroundColor: '#FFF8E9' }, miniGameGiftIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#F5E9CE', alignItems: 'center', justifyContent: 'center' }, miniGameGiftTitle: { color: C.ink, fontSize: 14, fontWeight: '900' }, miniGameGiftText: { color: C.muted, fontSize: 12, marginTop: 2 }, optionLetter: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }, optionLetterText: { color: C.purple, fontWeight: '900' }, optionText: { color: C.ink, fontSize: 16, fontWeight: '800' }, optionMeta: { color: C.muted, fontSize: 12, marginTop: 3 }, strike: { textDecorationLine: 'line-through' },
    resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: C.divider, paddingVertical: 10 }, points: { color: C.purple, fontSize: 21, fontWeight: '900' }, scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }, score: { color: C.purple, fontWeight: '900', fontSize: 16 }, rankRow: { flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderColor: C.divider, paddingVertical: 12 }, rank: { color: C.purple, fontWeight: '900', fontSize: 23, width: 42 }, word: { fontSize: 19, fontWeight: '900', color: C.ink }, iconButton: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
    tieBreakTimer: { borderRadius: 16, backgroundColor: C.pale, padding: 14, gap: 9 }, tieBreakTimerLabel: { color: C.muted, fontSize: 10, fontWeight: '900', letterSpacing: 1 }, tieBreakTimerValue: { color: C.purple, fontSize: 24, fontWeight: '900' }, tieBreakTrack: { height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: C.white }, tieBreakTrackFill: { height: '100%', backgroundColor: C.primary }, tieBreakScores: { gap: 8 }, tieBreakScore: { minHeight: 52, borderRadius: 14, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: C.field, borderWidth: 1, borderColor: C.border }, tieBreakScoreMine: { borderColor: C.purple, backgroundColor: C.pale }, tieBreakScoreName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }, tieBreakScoreRank: { width: 26, height: 26, overflow: 'hidden', borderRadius: 9, backgroundColor: C.white, color: C.purple, textAlign: 'center', textAlignVertical: 'center', fontWeight: '900', paddingTop: 4 }, tieBreakScorePoints: { color: C.purple, fontSize: 20, fontWeight: '900' },
    tieBreakQuestionCard: { padding: 0, gap: 0 }, tieBreakQuestionHeader: { minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 15, borderTopLeftRadius: 8, borderTopRightRadius: 8 }, tieBreakQuestionIcon: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }, tieBreakQuestionEyebrow: { color: C.heroAccent, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 }, tieBreakQuestionTitle: { color: '#FFFFFF', fontSize: 22, lineHeight: 27, fontWeight: '900', marginTop: 2 }, tieBreakPointBadge: { alignItems: 'center', justifyContent: 'center', minWidth: 67, borderRadius: 13, backgroundColor: C.yellow, paddingHorizontal: 9, paddingVertical: 7 }, tieBreakPointBadgeText: { color: C.ink, fontSize: 13, fontWeight: '900' }, tieBreakPointBadgeLabel: { color: C.ink, fontSize: 8, fontWeight: '900', letterSpacing: 1, marginTop: 1 }, tieBreakQuestionBody: { padding: 18, gap: 11 }, tieBreakTermCard: { minHeight: 93, justifyContent: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 15, paddingVertical: 13, borderRadius: 16, backgroundColor: C.pale, borderWidth: 1, borderColor: C.edge }, tieBreakTranslationCard: { backgroundColor: C.yellow, borderColor: C.yellow }, tieBreakTermLabel: { color: C.purple, fontSize: 9, fontWeight: '900', letterSpacing: 1.3, textAlign: 'center' }, tieBreakPrompt: { color: C.ink, fontSize: 26, lineHeight: 32, fontWeight: '900', textAlign: 'center' }, tieBreakOption: { color: C.ink, fontSize: 24, lineHeight: 30, fontWeight: '900', textAlign: 'center' }, tieBreakArrow: { height: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }, tieBreakArrowLine: { width: 28, height: 1, backgroundColor: C.border }, tieBreakArrowIcon: { width: 23, height: 23, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.border }, tieBreakQuestionPrompt: { color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.3, textAlign: 'center', marginTop: 2 }, tieBreakAnswers: { flexDirection: 'row', gap: 10 }, tieBreakAnswer: { minHeight: 66, flex: 1, borderRadius: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 8 }, tieBreakNo: { backgroundColor: C.coral, borderColor: C.errorInk }, tieBreakYes: { backgroundColor: C.green, borderColor: C.success }, tieBreakAnswerIconNo: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: C.white }, tieBreakAnswerIconYes: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: C.white }, tieBreakAnswerText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.8 }, tieBreakAnswerPoints: { color: C.muted, fontSize: 10, fontWeight: '700', marginTop: 2 },
    roundPicker: { gap: 10 }, roundOptions: { flexDirection: 'row', gap: 8 }, roundOption: { flex: 1, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: C.border, backgroundColor: C.field, alignItems: 'center', justifyContent: 'center' }, roundOptionSelected: { backgroundColor: C.primary, borderColor: C.primary }, roundOptionText: { color: C.ink, fontSize: 16, fontWeight: '900' }, difficultyText: { color: C.ink, fontSize: 14, fontWeight: '800' }, roundOptionTextSelected: { color: 'white' },
    suggestionPanel: { gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: C.field }, rarityPicker: { gap: 7 }, rarityHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, rarityValue: { minWidth: 76, alignItems: 'center', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: C.pale }, rarityValueText: { color: C.purple, fontSize: 12, fontWeight: '900' }, raritySlider: { height: 34, justifyContent: 'center', paddingHorizontal: 12 }, rarityRail: { height: 24, justifyContent: 'center', position: 'relative' }, rarityTrack: { position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: C.border }, rarityFill: { position: 'absolute', left: 0, height: 6, borderRadius: 3, backgroundColor: C.primary }, rarityStop: { position: 'absolute', top: 7, width: 10, height: 10, marginLeft: -5, borderWidth: 2, borderRadius: 5, borderColor: C.muted, backgroundColor: C.white }, rarityStopActive: { borderColor: C.primary, backgroundColor: C.white }, rarityThumb: { position: 'absolute', top: 0, width: 24, height: 24, marginLeft: -12, borderWidth: 3, borderRadius: 12, borderColor: C.primary, backgroundColor: C.white, elevation: 2, shadowColor: '#000000', shadowOpacity: .16, shadowOffset: { width: 0, height: 2 }, shadowRadius: 3 }, rarityLabels: { flexDirection: 'row', justifyContent: 'space-between' }, rarityLabel: { flex: 1, color: C.muted, fontSize: 11, fontWeight: '700', textAlign: 'center' }, rarityLabelActive: { color: C.primary, fontWeight: '900' }, suggestionButton: { width: '100%' },
    botDifficultyOptions: { flexDirection: 'row', gap: 3, marginTop: 10, padding: 3, borderRadius: 14, backgroundColor: C.field, borderWidth: 1, borderColor: C.border }, botDifficultyOption: { flex: 1, minHeight: 36, borderRadius: 11, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }, botDifficultyOptionSelected: { backgroundColor: C.primary }, botDifficultyText: { color: C.muted, fontSize: 12, fontWeight: '800' }, botDifficultyTextSelected: { color: C.white }, botRemoveButton: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', backgroundColor: C.field, borderWidth: 1, borderColor: C.border },
    suggestionPanel: { gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: C.field }, rarityPicker: { gap: 7 }, rarityHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, rarityValue: { minWidth: 76, alignItems: 'center', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: C.pale }, rarityValueText: { color: C.purple, fontSize: 12, fontWeight: '900' }, raritySlider: { height: 34, justifyContent: 'center', paddingHorizontal: 12 }, rarityRail: { height: 24, justifyContent: 'center', position: 'relative' }, rarityTrack: { position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: C.border }, rarityFill: { position: 'absolute', left: 0, height: 6, borderRadius: 3, backgroundColor: C.primary }, rarityStop: { position: 'absolute', top: 7, width: 10, height: 10, marginLeft: -5, borderWidth: 2, borderRadius: 5, borderColor: C.muted, backgroundColor: C.white }, rarityStopActive: { borderColor: C.primary, backgroundColor: C.white }, rarityThumb: { position: 'absolute', top: 0, width: 24, height: 24, marginLeft: -12, borderWidth: 3, borderRadius: 12, borderColor: C.primary, backgroundColor: C.white, elevation: 2, shadowColor: '#000000', shadowOpacity: .16, shadowOffset: { width: 0, height: 2 }, shadowRadius: 3 }, rarityLabels: { flexDirection: 'row', justifyContent: 'space-between' }, rarityLabel: { flex: 1, color: C.muted, fontSize: 11, fontWeight: '700', textAlign: 'center' }, rarityLabelActive: { color: C.primary, fontWeight: '900' }, suggestionButton: { width: '100%' },
    cardCompact: { padding: 16, gap: 12, borderRadius: 18 },
    titleCompact: { fontSize: 23, lineHeight: 28 },
    heroCompact: { padding: 18, gap: 12, borderRadius: 18 },
    heroTitleCompact: { fontSize: 30, lineHeight: 36 },
    heroPillCompact: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 8, flexWrap: 'wrap' },
    heroPillTextCompact: { fontSize: 9, letterSpacing: 0 },
    setupInputWrap: { flex: 1, minWidth: 0 },
    optionCopy: { flex: 1, minWidth: 0 },
    resultPrompt: { color: C.ink, fontSize: 16, fontWeight: '800' },
    resultAnswerCard: { width: '100%', minWidth: 0, borderRadius: 18, padding: 16, gap: 7, borderWidth: 1, borderLeftWidth: 4 },
    resultCorrectCard: { backgroundColor: C.green, borderColor: C.successBorder },
    resultWrongCard: { backgroundColor: C.coral, borderColor: C.errorInk },
    resultAnswerHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    resultAnswerIcon: { width: 25, height: 25, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white },
    resultCorrectIcon: { borderWidth: 1, borderColor: C.successBorder },
    resultWrongIcon: { borderWidth: 1, borderColor: C.errorInk },
    resultAnswerLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1.1 },
    resultAnswerText: { flex: 1, minWidth: 0, color: C.ink, fontSize: 23, lineHeight: 29, fontWeight: '900' },
    resultAnswerDescription: { color: C.muted, fontSize: 14, lineHeight: 20 },
    resultNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
    resultCopy: { flex: 1, minWidth: 0 },
    youBadge: { borderRadius: 8, backgroundColor: C.pale, paddingHorizontal: 7, paddingVertical: 3 },
    youBadgeText: { color: C.purple, fontSize: 10, fontWeight: '900' },
  });
}
s = buildStyles();
