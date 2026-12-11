'use client';

import { type FormEvent, useState } from 'react';
import {
  displayValue,
  isPercent,
  resolveSpeedInput,
  ROLL,
  type RolledSub,
  type SpeedInputMode,
  type StatType,
} from '../../../lib/utils/relicSim';
import { getWeight } from '../../../lib/utils/scorer';
import { SimulationResults } from '../../build/relicSim';
import styles from '../../styles/score.module.css';
import sim from '../../styles/simulator.module.css';
import { PARTS, STAT_LABELS, useCharacterOptions } from '../relicOptions';

const ratioStats = ['HPAddedRatio', 'AttackAddedRatio', 'DefenceAddedRatio'];
const mainStats: Record<number, string[]> = {
  1: ['HPDelta'],
  2: ['AttackDelta'],
  3: [
    ...ratioStats,
    'CriticalChanceBase',
    'CriticalDamageBase',
    'HealRatioBase',
    'StatusProbabilityBase',
  ],
  4: [...ratioStats, 'SpeedDelta'],
  5: [
    ...ratioStats,
    'PhysicalAddedRatio',
    'FireAddedRatio',
    'IceAddedRatio',
    'ThunderAddedRatio',
    'WindAddedRatio',
    'QuantumAddedRatio',
    'ImaginaryAddedRatio',
  ],
  6: [...ratioStats, 'BreakDamageAddedRatioBase', 'SPRatioBase'],
};
const subTypes = Object.keys(ROLL) as StatType[];

type SubInput = { type: StatType | ''; value: string; upgrades: number };
type Simulation = {
  id: number;
  subs: RolledSub[];
  weight: ReturnType<typeof getWeight>;
  mainScore: number;
  speedEstimate?: { displayed: number; assumed: number };
};

export default function SimulatorToolPage() {
  const characters = useCharacterOptions();
  const [characterId, setCharacterId] = useState('');
  const [slot, setSlot] = useState(1);
  const [mainType, setMainType] = useState('HPDelta');
  const [subs, setSubs] = useState<SubInput[]>(
    Array.from({ length: 4 }, () => ({ type: '', value: '', upgrades: 0 })),
  );
  const [speedMode, setSpeedMode] = useState<SpeedInputMode>('display');
  const [error, setError] = useState('');
  const [simulation, setSimulation] = useState<Simulation | null>(null);

  function updateSub(index: number, changes: Partial<SubInput>) {
    setSubs((current) => current.map((sub, i) => (i === index ? { ...sub, ...changes } : sub)));
  }

  function selectMain(type: string) {
    setMainType(type);
    setSubs((current) =>
      current.map((sub) => (sub.type === type ? { type: '', value: '', upgrades: 0 } : sub)),
    );
  }

  function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const totalUpgrades = subs.reduce((total, sub) => total + sub.upgrades, 0);
    if (totalUpgrades !== 4 && totalUpgrades !== 5) {
      setError('強化回数の合計を4回または5回にしてください。');
      return;
    }

    const rolledSubs: RolledSub[] = [];
    let speedEstimate: Simulation['speedEstimate'];
    for (const sub of subs) {
      if (!sub.type) return;
      const value = Number(sub.value);
      const count = sub.upgrades + 1;
      if (sub.type === 'SpeedDelta') {
        const speed = resolveSpeedInput(value, count, speedMode);
        if (speed.value === undefined) {
          setError(
            `速度は、強化回数に応じた${speedMode === 'display' ? '整数の表示値' : '取り得る実値'}（${speed.min}〜${speed.max}）を入力してください。`,
          );
          return;
        }
        rolledSubs.push({ type: sub.type, value: speed.value, count });
        if (speedMode === 'display') speedEstimate = { displayed: value, assumed: speed.value };
        continue;
      }
      const [low, , high] = ROLL[sub.type];
      const divisor = isPercent(sub.type) ? 100 : 1;
      const min = displayValue((low * count) / divisor, sub.type);
      const max = displayValue((high * count) / divisor, sub.type);
      if (!Number.isFinite(value) || value < min || value > max) {
        setError(
          `${STAT_LABELS[sub.type]}の現在値は、強化回数に応じて${min}〜${max}を入力してください。`,
        );
        return;
      }
      rolledSubs.push({ type: sub.type, value: value / divisor, count });
    }

    const weight = getWeight(characterId);
    if (!weight) return;
    setError('');
    setSimulation((previous) => ({
      id: (previous?.id ?? 0) + 1,
      subs: rolledSubs,
      weight,
      mainScore: (weight.main[slot]?.[mainType] ?? 0) * 100,
      speedEstimate,
    }));
  }

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <header className={styles.header}>
          <h1 className={styles.title}>振り直しシミュレーター</h1>
          <p className={styles.description}>
            +15の遺物を振り直したときのスコア分布と、現在よりスコアが上がる確率を計算します。
          </p>
        </header>

        <form className={`${styles.formPanel} ${sim.toolForm}`} onSubmit={run}>
          <div className={styles.fields}>
            <label className={styles.field}>
              <span>キャラクター</span>
              <select
                required
                value={characterId}
                onChange={(event) => setCharacterId(event.target.value)}
              >
                <option value="">選択してください</option>
                {characters.map(([id, , name]) => (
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
                    const nextSlot = Number(event.target.value);
                    setSlot(nextSlot);
                    selectMain(mainStats[nextSlot][0]);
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
                <span>メインステータス</span>
                <select value={mainType} onChange={(event) => selectMain(event.target.value)}>
                  {mainStats[slot].map((type) => (
                    <option key={type} value={type}>
                      {STAT_LABELS[type]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <fieldset className={styles.subFieldset}>
            <legend>サブステータス</legend>
            <div className={styles.subList}>
              {subs.map((sub, index) => (
                <div className={sim.subFields} key={index}>
                  <label className={styles.field}>
                    <span>種類 {index + 1}</span>
                    <select
                      required
                      value={sub.type}
                      onChange={(event) =>
                        updateSub(index, {
                          type: event.target.value as SubInput['type'],
                          value: '',
                        })
                      }
                    >
                      <option value="">選択してください</option>
                      {subTypes
                        .filter(
                          (type) =>
                            type !== mainType &&
                            !subs.some((other, i) => i !== index && other.type === type),
                        )
                        .map((type) => (
                          <option key={type} value={type}>
                            {STAT_LABELS[type]}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>現在値{sub.type && isPercent(sub.type) ? ' (%)' : ''}</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step={
                        sub.type &&
                        (isPercent(sub.type) ||
                          (sub.type === 'SpeedDelta' && speedMode === 'exact'))
                          ? '0.1'
                          : '1'
                      }
                      inputMode="decimal"
                      value={sub.value}
                      onChange={(event) => updateSub(index, { value: event.target.value })}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>強化回数</span>
                    <select
                      value={sub.upgrades}
                      onChange={(event) =>
                        updateSub(index, { upgrades: Number(event.target.value) })
                      }
                    >
                      {[0, 1, 2, 3, 4, 5].map((count) => (
                        <option key={count} value={count}>
                          {count}回
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ))}
            </div>
            {subs.some((sub) => sub.type === 'SpeedDelta') && (
              <label className={styles.field}>
                <span>速度の入力方法</span>
                <select
                  value={speedMode}
                  onChange={(event) =>
                    setSpeedMode(event.target.value === 'exact' ? 'exact' : 'display')
                  }
                >
                  <option value="display">ゲーム内の表示値（整数・概算）</option>
                  <option value="exact">実際の速度（小数可）</option>
                </select>
              </label>
            )}
            <p className={styles.hint}>
              速度以外の現在値はゲーム内の表示値（3.2%なら3.2）を入力してください。強化回数に初期付与は含めません。
            </p>
          </fieldset>
          {error && <p role="alert">{error}</p>}
          <button className={sim.runButton} type="submit">
            シミュレーションする
          </button>
        </form>

        {simulation && (
          <section aria-label="振り直しシミュレーション結果" aria-live="polite">
            <SimulationResults key={simulation.id} {...simulation} />
            {simulation.speedEstimate && (
              <p className={styles.hint}>
                {`速度の表示値 ${simulation.speedEstimate.displayed} は、候補の中央の値 ${simulation.speedEstimate.assumed} として計算しています。改善確率は概算です。`}
              </p>
            )}
            <p className={styles.hint}>現在のスコアと改善確率は、入力値に基づく目安です。</p>
          </section>
        )}
      </div>
    </main>
  );
}
