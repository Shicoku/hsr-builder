'use client';

import { useMemo, useState } from 'react';
import { maxVal, weightData } from '../../../lib/utils/scorer';
import styles from '../../styles/score.module.css';
import { PARTS, STAT_LABELS, type CharacterWeight, useCharacterOptions } from '../relicOptions';

type SubInput = { type: string; value: string };
function rankFor(score: number) {
  if (score >= 100) return 'SS';
  if (score >= 90) return 'S';
  if (score >= 60) return 'A';
  if (score >= 40) return 'B';
  if (score >= 10) return 'C';
  return 'D';
}

export default function ScoreToolPage() {
  const sortedCharacters = useCharacterOptions();
  const [characterId, setCharacterId] = useState('');
  const [slot, setSlot] = useState(1);
  const [level, setLevel] = useState(15);
  const [mainType, setMainType] = useState('');
  const [subs, setSubs] = useState<SubInput[]>([
    { type: '', value: '' },
    { type: '', value: '' },
    { type: '', value: '' },
    { type: '', value: '' },
  ]);

  const character = characterId
    ? (weightData as Record<string, CharacterWeight>)[characterId]
    : undefined;
  const mainOptions = Object.keys(character?.main?.[slot] ?? {}).filter(
    (type) => (character?.main?.[slot]?.[type] ?? 0) > 0,
  );
  const subOptions = [...new Set([...Object.keys(character?.weight ?? {}), 'DefenceDelta'])].filter(
    (type) =>
      type !== mainType &&
      ((character?.weight?.[type] ?? 0) > 0 || type === 'DefenceDelta') &&
      type in maxVal,
  );

  const result = useMemo(() => {
    if (!character || !mainType) return null;
    const mainWeight = character.main[slot]?.[mainType] ?? 0;
    const mainScore = ((level + 1) / 16) * mainWeight * 100;
    const subScore = subs.reduce((sum, sub) => {
      if (!sub.type || sub.value === '') return sum;
      const value = Number(sub.value);
      if (!Number.isFinite(value) || value < 0) return sum;
      const normalizedValue = maxVal[sub.type as keyof typeof maxVal] < 1 ? value / 100 : value;
      return (
        sum +
        (normalizedValue / maxVal[sub.type as keyof typeof maxVal]) *
          (character.weight[sub.type] ?? 0) *
          100
      );
    }, 0);
    const score = mainScore * 0.5 + subScore * 0.5;
    return { mainScore, subScore, score };
  }, [character, level, mainType, slot, subs]);

  function updateSub(index: number, field: keyof SubInput, value: string) {
    setSubs((current) => current.map((sub, i) => (i === index ? { ...sub, [field]: value } : sub)));
  }

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <header className={styles.header}>
          <h1 className={styles.title}>遺物スコア計算</h1>
          <p className={styles.description}>
            キャラクターと遺物のステータスを入力すると、遺物1個分のスコアを計算します。
          </p>
        </header>

        <div className={styles.layout}>
          <section className={styles.formPanel} aria-labelledby="input-heading">
            <h2 id="input-heading" className={styles.sectionTitle}>
              遺物データ
            </h2>
            <div className={styles.fields}>
              <label className={styles.field}>
                <span>キャラクター</span>
                <select
                  value={characterId}
                  onChange={(event) => {
                    setCharacterId(event.target.value);
                    setMainType('');
                  }}
                >
                  <option value="">選択してください</option>
                  {sortedCharacters.map(([id, , name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.fieldRow}>
                <label className={styles.field}>
                  <span>部位</span>
                  <select
                    value={slot}
                    onChange={(event) => {
                      setSlot(Number(event.target.value));
                      setMainType('');
                    }}
                  >
                    {Object.entries(PARTS).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>遺物レベル</span>
                  <select value={level} onChange={(event) => setLevel(Number(event.target.value))}>
                    {Array.from({ length: 16 }, (_, i) => (
                      <option key={i} value={i}>
                        +{i}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className={styles.field}>
                <span>メインステータス</span>
                <select
                  value={mainType}
                  onChange={(event) => {
                    const nextMainType = event.target.value;
                    setMainType(nextMainType);
                    setSubs((current) =>
                      current.map((sub) =>
                        sub.type === nextMainType ? { type: '', value: '' } : sub,
                      ),
                    );
                  }}
                  disabled={!character}
                >
                  <option value="">選択してください</option>
                  {mainOptions.map((type) => (
                    <option key={type} value={type}>
                      {STAT_LABELS[type] ?? type}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className={styles.subFieldset}>
              <legend>
                サブステータス <span>（入力は任意）</span>
              </legend>
              <div className={styles.subList}>
                {subs.map((sub, index) => (
                  <div className={styles.subRow} key={index}>
                    <label className={styles.srOnly} htmlFor={`sub-stat-${index}`}>
                      サブステータス {index + 1}
                    </label>
                    <select
                      id={`sub-stat-${index}`}
                      value={sub.type}
                      disabled={!character}
                      onChange={(event) => updateSub(index, 'type', event.target.value)}
                    >
                      <option value="">未選択</option>
                      {subOptions.map((type) => (
                        <option key={type} value={type}>
                          {STAT_LABELS[type] ?? type}
                        </option>
                      ))}
                    </select>
                    <label className={styles.srOnly} htmlFor={`sub-value-${index}`}>
                      サブステータス {index + 1} の値
                    </label>
                    <input
                      id={`sub-value-${index}`}
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      placeholder="値"
                      value={sub.value}
                      onChange={(event) => updateSub(index, 'value', event.target.value)}
                      disabled={!sub.type}
                    />
                  </div>
                ))}
              </div>
              <p className={styles.hint}>
                %表示のステータスはゲーム内の表示値（例：3.2）で入力してください。
              </p>
            </fieldset>
          </section>

          <aside className={styles.resultPanel} aria-live="polite" aria-label="計算結果">
            <p className={styles.resultLabel}>遺物スコア</p>
            {result ? (
              <>
                <div className={styles.scoreLine}>
                  <strong>{result.score.toFixed(1)}</strong>
                  <span>{rankFor(result.score)}</span>
                </div>
                <dl className={styles.breakdown}>
                  <div>
                    <dt>メインスコア（50%）</dt>
                    <dd>{result.mainScore.toFixed(1)}</dd>
                  </div>
                  <div>
                    <dt>サブスコア（50%）</dt>
                    <dd>{result.subScore.toFixed(1)}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className={styles.resultPlaceholder}>
                キャラクターとメインステータスを選ぶと、スコアが表示されます。
              </p>
            )}
            <p className={styles.formula}>遺物スコア = メインスコア × 0.5 + サブスコア × 0.5</p>
            <p className={styles.estimateNote}>
              スコアはキャラクター別の重みと入力値から算出した推定値です。目安としてご利用ください。
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
