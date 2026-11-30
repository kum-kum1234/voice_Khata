import { useCallback, useEffect, useRef, useState } from 'react';

function errorMessage(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission is not available. Allow access or type below.';
    case 'no-speech':
      return 'No speech was heard. Please try again or type your entry.';
    case 'audio-capture':
      return 'No microphone was found. Please connect one or type below.';
    case 'network':
      return 'Speech recognition needs an internet connection. Typed input still works.';
    case 'language-not-supported':
      return 'This speech language is not supported. Try English or type below.';
    default:
      return 'Could not hear that. Please try again or type below.';
  }
}

export function useSpeech({ language }) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const [supported, setSupported] = useState(false);
  const recognitionRef = useRef(null);
  const finalCallbackRef = useRef(null);

  useEffect(() => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSupported(Boolean(Recognition));
    return () => recognitionRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    finalCallbackRef.current = null;
    setListening(false);
    setTranscript('');
    setError('');
  }, []);

  const start = useCallback((onFinal) => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setError('Voice input is not supported in this browser. Use Chrome or Edge, or type below.');
      return;
    }

    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();
    finalCallbackRef.current = onFinal;
    setError('');
    setTranscript('');

    const recognition = new Recognition();
    let finalText = '';
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      let interimText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) finalText += `${result[0].transcript} `;
        else interimText += result[0].transcript;
      }
      setTranscript(`${finalText} ${interimText}`.trim());
    };
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') setError(errorMessage(event.error));
    };
    recognition.onend = () => {
      setListening(false);
      const text = finalText.trim();
      const callback = finalCallbackRef.current;
      finalCallbackRef.current = null;
      if (text) callback?.(text);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      setError('Microphone is already busy. Please wait a moment and try again.');
    }
  }, [language]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const speak = useCallback((text, lang = language) => {
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.96;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((candidate) => candidate.lang.toLowerCase() === lang.toLowerCase())
      || voices.find((candidate) => candidate.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }, [language]);

  return { listening, transcript, error, supported, start, stop, reset, speak };
}
