'use client';

import { useEffect, useMemo, useState } from 'react';
import { type Weight, weightData } from '../../lib/utils/scorer';

export const STAT_LABELS: Record<string, string> = {
  HPDelta: 'HP(実数)',
  AttackDelta: '攻撃力(実数)',
  DefenceDelta: '防御力(実数)',
  HPAddedRatio: 'HP(%)',
  AttackAddedRatio: '攻撃力(%)',
  DefenceAddedRatio: '防御力(%)',
  SpeedDelta: '速度',
  CriticalChanceBase: '会心率(%)',
  CriticalDamageBase: '会心ダメージ(%)',
  StatusProbabilityBase: '効果命中',
  StatusResistanceBase: '効果抵抗',
  BreakDamageAddedRatioBase: '撃破特攻',
  HealRatioBase: '治癒量',
  PhysicalAddedRatio: '物理属性ダメージ',
  FireAddedRatio: '火属性ダメージ',
  IceAddedRatio: '氷属性ダメージ',
  ThunderAddedRatio: '雷属性ダメージ',
  WindAddedRatio: '風属性ダメージ',
  QuantumAddedRatio: '量子属性ダメージ',
  ImaginaryAddedRatio: '虚数属性ダメージ',
  SPRatioBase: 'EP回復効率',
};

export const PARTS: Record<number, string> = {
  1: '頭',
  2: '手',
  3: '胴体',
  4: '足',
  5: 'オーブ',
  6: '縄',
};

export type CharacterWeight = Weight & { name?: string; path?: string };
const characters = Object.entries(weightData as Record<string, CharacterWeight>).filter(
  ([, item]) => item?.main && item?.weight,
);

export function useCharacterOptions() {
  const [localizedNames, setLocalizedNames] = useState<Record<string, string>>({});
  const [localizedPaths, setLocalizedPaths] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    fetch(
      'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_min/jp/characters.json',
    )
      .then((response) => {
        if (!response.ok) throw new Error('キャラクター名を取得できませんでした');
        return response.json() as Promise<Record<string, { name?: string; path?: string }>>;
      })
      .then((data) => {
        if (!cancelled) {
          setLocalizedNames(
            Object.fromEntries(Object.entries(data).map(([id, item]) => [id, item.name ?? ''])),
          );
          setLocalizedPaths(
            Object.fromEntries(Object.entries(data).map(([id, item]) => [id, item.path ?? ''])),
          );
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const sortedCharacters = useMemo(() => {
    const pathLabels: Record<string, string> = {
      destruction: '壊滅',
      warrior: '壊滅',
      preservation: '存護',
      knight: '存護',
      hunt: '巡狩',
      rogue: '巡狩',
      erudition: '知恵',
      mage: '知恵',
      nihility: '虚無',
      warlock: '虚無',
      abundance: '豊穣',
      priest: '豊穣',
      harmony: '調和',
      shaman: '調和',
      remembrance: '記憶',
      memory: '記憶',
      elation: '愉悦',
    };
    const fallbackPaths: Record<string, string> = {
      '8001': 'Destruction',
      '8003': 'Preservation',
      '8005': 'Harmony',
      '8007': 'Remembrance',
    };
    const seenTrailblazerPaths = new Set<string>();

    return characters
      .filter(([id]) => !/^800\d+$/.test(id) || Number(id) % 2 === 1)
      .map(([id, item]) => {
        const rawName = localizedNames[id] || item.name || '';
        const isTrailblazer = /^800\d+$/.test(id) || rawName.includes('{NICKNAME}');
        const name = rawName.replaceAll('{NICKNAME}', '開拓者');
        const rawPath = localizedPaths[id] || item.path || fallbackPaths[id] || '';
        const normalizedPath = rawPath
          .replace(/^Path\s*of\s*/i, '')
          .replace(/[^a-z]/gi, '')
          .toLowerCase();
        const path =
          pathLabels[normalizedPath] || (/[^\u0000-\u007f]/.test(rawPath) ? rawPath : '');
        const displayName = isTrailblazer ? '開拓者' : name;
        return [
          id,
          item,
          isTrailblazer && path ? `${displayName}(${path})` : displayName,
          path,
          isTrailblazer,
        ] as const;
      })
      .filter(([, , name, path, isTrailblazer]) => {
        if (!name) return false;
        if (!isTrailblazer) return true;
        if (!path || seenTrailblazerPaths.has(path)) return false;
        seenTrailblazerPaths.add(path);
        return true;
      })
      .sort((a, b) => a[2].localeCompare(b[2], 'ja'));
  }, [localizedNames, localizedPaths]);

  return sortedCharacters;
}
