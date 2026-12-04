"use client";

import { getSpeechToken, invalidateSpeechToken } from "./token";
import { SpeechError, type PronResult } from "./types";
import type { SpeechLang } from "./voice";

/**
 * Scores one utterance against `referenceText` with Azure Speech
 * Pronunciation Assessment (nl-NL, or es-ES for the Spanish track).
 *
 * The caller owns the MediaStream (so it can also feed a MediaRecorder for
 * "play mine"); the SDK only reads from it. Audio goes straight from the
 * browser to Azure — nothing passes through or is stored by our server.
 *
 * Uses continuous recognition rather than recognizeOnce so that `stop()` (the
 * Stop button, or the caller's safety timeout) is a real end-of-audio: the SDK
 * flushes what it has sent and Azure returns the final phrase. Without that,
 * merely stopping the mic tracks leaves the recogniser waiting for silence
 * that never arrives. We resolve on the first recognised phrase, which is
 * what a single "say it" item is.
 *
 * The SDK (~400 KB) is dynamic-imported so it only loads on speaking screens.
 */
export function assessPronunciation(opts: {
  referenceText: string;
  stream: MediaStream;
  lang?: SpeechLang;
  /** detect omitted / inserted words — on for "from memory" role-play turns */
  miscue?: boolean;
  /** fired once Azure is actually listening, so the UI can say "speak now" */
  onListening?: () => void;
}): { result: Promise<PronResult>; stop: () => void } {
  let stopRequested = false;
  let stopNow: (() => void) | null = null;

  const stop = () => {
    stopRequested = true;
    stopNow?.();
  };

  const result = (async () => {
    const [sdk, { token, region }] = await Promise.all([
      import("microsoft-cognitiveservices-speech-sdk"),
      getSpeechToken(),
    ]);

    const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(token, region);
    speechConfig.speechRecognitionLanguage = opts.lang ?? "nl-NL";
    // Learners pause mid-sentence; don't end the phrase at the default ~500 ms.
    speechConfig.setProperty(sdk.PropertyId.Speech_SegmentationSilenceTimeoutMs, "1300");

    const audioConfig = sdk.AudioConfig.fromStreamInput(opts.stream);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

    const pa = new sdk.PronunciationAssessmentConfig(
      opts.referenceText,
      sdk.PronunciationAssessmentGradingSystem.HundredMark,
      sdk.PronunciationAssessmentGranularity.Phoneme,
      opts.miscue ?? false,
    );
    pa.applyTo(recognizer);

    return await new Promise<PronResult>((resolve, reject) => {
      let settled = false;
      const settle = (fn: () => void) => {
        if (settled) return;
        settled = true;
        const close = () => recognizer.close();
        recognizer.stopContinuousRecognitionAsync(close, close);
        fn();
      };

      stopNow = () => recognizer.stopContinuousRecognitionAsync();

      recognizer.sessionStarted = () => opts.onListening?.();

      recognizer.recognized = (_s, e) => {
        if (e.result.reason === sdk.ResultReason.RecognizedSpeech) {
          const pr = sdk.PronunciationAssessmentResult.fromResult(e.result);
          const words = (pr.detailResult?.Words ?? []).map((w) => ({
            word: w.Word,
            accuracy: Math.round(w.PronunciationAssessment?.AccuracyScore ?? 0),
            errorType: w.PronunciationAssessment?.ErrorType ?? "None",
          }));
          settle(() =>
            resolve({
              engine: "azure",
              pron: Math.round(pr.pronunciationScore ?? 0),
              accuracy: Math.round(pr.accuracyScore ?? 0),
              fluency: Math.round(pr.fluencyScore ?? 0),
              completeness: Math.round(pr.completenessScore ?? 0),
              words,
              recognized: e.result.text ?? "",
            }),
          );
        } else if (e.result.reason === sdk.ResultReason.NoMatch) {
          settle(() => reject(new SpeechError("no_speech")));
        }
      };

      recognizer.canceled = (_s, e) => {
        if (e.reason === sdk.CancellationReason.EndOfStream) {
          settle(() => reject(new SpeechError("no_speech")));
          return;
        }
        if (e.errorCode === sdk.CancellationErrorCode.AuthenticationFailure) invalidateSpeechToken();
        settle(() => reject(new SpeechError("network", e.errorDetails)));
      };

      // Stopped (by us or the service) without a recognised phrase.
      recognizer.sessionStopped = () => settle(() => reject(new SpeechError("no_speech")));

      recognizer.startContinuousRecognitionAsync(
        () => {
          // Stop was pressed while we were still connecting.
          if (stopRequested) recognizer.stopContinuousRecognitionAsync();
        },
        (err) => settle(() => reject(new SpeechError("network", String(err)))),
      );
    });
  })();

  return { result, stop };
}
