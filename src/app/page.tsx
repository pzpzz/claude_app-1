"use client";

import { useState, useEffect } from "react";

interface Asset {
  id: string;
  name: string;
  ticker: string;
  currentValue: number;
  targetPercent: number;
}

interface RebalanceAction {
  asset: Asset;
  currentPercent: number;
  difference: number;
  action: "BUY" | "SELL" | "HOLD";
  amount: number;
}

const generateId = () => Math.random().toString(36).substr(2, 9);

const STORAGE_KEY = "portfolio-rebalancer-data";

export default function Home() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [newAsset, setNewAsset] = useState({ name: "", ticker: "", currentValue: "", targetPercent: "" });
  const [results, setResults] = useState<RebalanceAction[]>([]);
  const [showResults, setShowResults] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setAssets(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load saved data");
      }
    }
  }, []);

  // Save to localStorage whenever assets change
  useEffect(() => {
    if (assets.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(assets));
    }
  }, [assets]);

  const addAsset = () => {
    if (!newAsset.name || !newAsset.currentValue || !newAsset.targetPercent) return;

    const asset: Asset = {
      id: generateId(),
      name: newAsset.name,
      ticker: newAsset.ticker.toUpperCase(),
      currentValue: parseFloat(newAsset.currentValue),
      targetPercent: parseFloat(newAsset.targetPercent),
    };

    setAssets([...assets, asset]);
    setNewAsset({ name: "", ticker: "", currentValue: "", targetPercent: "" });
    setShowResults(false);
  };

  const removeAsset = (id: string) => {
    setAssets(assets.filter(a => a.id !== id));
    setShowResults(false);
  };

  const updateAsset = (id: string, field: keyof Asset, value: string | number) => {
    setAssets(assets.map(a => {
      if (a.id === id) {
        if (field === "currentValue" || field === "targetPercent") {
          return { ...a, [field]: parseFloat(value as string) || 0 };
        }
        return { ...a, [field]: value };
      }
      return a;
    }));
    setShowResults(false);
  };

  const calculateRebalance = () => {
    const totalValue = assets.reduce((sum, a) => sum + a.currentValue, 0);
    const totalTargetPercent = assets.reduce((sum, a) => sum + a.targetPercent, 0);

    if (totalValue === 0) {
      alert("총 자산 가치가 0입니다.");
      return;
    }

    if (Math.abs(totalTargetPercent - 100) > 0.01) {
      alert(`목표 비율 합계가 ${totalTargetPercent.toFixed(1)}%입니다. 100%가 되어야 합니다.`);
      return;
    }

    const actions: RebalanceAction[] = assets.map(asset => {
      const currentPercent = (asset.currentValue / totalValue) * 100;
      const targetValue = (asset.targetPercent / 100) * totalValue;
      const difference = asset.targetPercent - currentPercent;
      const amount = Math.abs(targetValue - asset.currentValue);

      let action: "BUY" | "SELL" | "HOLD" = "HOLD";
      if (difference > 0.5) action = "BUY";
      else if (difference < -0.5) action = "SELL";

      return {
        asset,
        currentPercent,
        difference,
        action,
        amount,
      };
    });

    // Sort by action priority: SELL first, then BUY, then HOLD
    actions.sort((a, b) => {
      const order = { SELL: 0, BUY: 1, HOLD: 2 };
      return order[a.action] - order[b.action];
    });

    setResults(actions);
    setShowResults(true);
  };

  const totalValue = assets.reduce((sum, a) => sum + a.currentValue, 0);
  const totalTargetPercent = assets.reduce((sum, a) => sum + a.targetPercent, 0);

  const clearAll = () => {
    if (confirm("모든 데이터를 삭제하시겠습니까?")) {
      setAssets([]);
      setResults([]);
      setShowResults(false);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('ko-KR', {
      style: 'currency',
      currency: 'KRW',
      maximumFractionDigits: 0
    }).format(value);
  };

  return (
    <div className="min-h-screen bg-zinc-900 text-white p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold mb-2">포트폴리오 리밸런서</h1>
          <p className="text-zinc-400">목표 비율에 맞게 매수/매도 금액을 계산합니다</p>
        </header>

        {/* Add New Asset */}
        <section className="bg-zinc-800 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-semibold mb-4">자산 추가</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <input
              type="text"
              placeholder="자산명 (예: 미국주식)"
              value={newAsset.name}
              onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
              className="bg-zinc-700 rounded px-3 py-2 text-sm col-span-2 md:col-span-1"
            />
            <input
              type="text"
              placeholder="티커 (예: VOO)"
              value={newAsset.ticker}
              onChange={(e) => setNewAsset({ ...newAsset, ticker: e.target.value })}
              className="bg-zinc-700 rounded px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="현재 가치 (원)"
              value={newAsset.currentValue}
              onChange={(e) => setNewAsset({ ...newAsset, currentValue: e.target.value })}
              className="bg-zinc-700 rounded px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="목표 비율 (%)"
              value={newAsset.targetPercent}
              onChange={(e) => setNewAsset({ ...newAsset, targetPercent: e.target.value })}
              className="bg-zinc-700 rounded px-3 py-2 text-sm"
            />
            <button
              onClick={addAsset}
              className="bg-blue-600 hover:bg-blue-700 rounded px-4 py-2 text-sm font-medium transition"
            >
              추가
            </button>
          </div>
        </section>

        {/* Asset List */}
        {assets.length > 0 && (
          <section className="bg-zinc-800 rounded-lg p-4 mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">보유 자산</h2>
              <button
                onClick={clearAll}
                className="text-red-400 hover:text-red-300 text-sm"
              >
                전체 삭제
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-zinc-400 border-b border-zinc-700">
                    <th className="text-left py-2 px-2">자산명</th>
                    <th className="text-left py-2 px-2">티커</th>
                    <th className="text-right py-2 px-2">현재 가치</th>
                    <th className="text-right py-2 px-2">현재 비율</th>
                    <th className="text-right py-2 px-2">목표 비율</th>
                    <th className="text-center py-2 px-2">삭제</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((asset) => {
                    const currentPercent = totalValue > 0 ? (asset.currentValue / totalValue) * 100 : 0;
                    return (
                      <tr key={asset.id} className="border-b border-zinc-700/50">
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={asset.name}
                            onChange={(e) => updateAsset(asset.id, "name", e.target.value)}
                            className="bg-transparent w-full"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={asset.ticker}
                            onChange={(e) => updateAsset(asset.id, "ticker", e.target.value.toUpperCase())}
                            className="bg-transparent w-20"
                          />
                        </td>
                        <td className="text-right py-2 px-2">
                          <input
                            type="number"
                            value={asset.currentValue}
                            onChange={(e) => updateAsset(asset.id, "currentValue", e.target.value)}
                            className="bg-transparent w-28 text-right"
                          />
                        </td>
                        <td className="text-right py-2 px-2 text-zinc-400">
                          {currentPercent.toFixed(1)}%
                        </td>
                        <td className="text-right py-2 px-2">
                          <input
                            type="number"
                            value={asset.targetPercent}
                            onChange={(e) => updateAsset(asset.id, "targetPercent", e.target.value)}
                            className="bg-transparent w-16 text-right"
                          />%
                        </td>
                        <td className="text-center py-2 px-2">
                          <button
                            onClick={() => removeAsset(asset.id)}
                            className="text-red-400 hover:text-red-300"
                          >
                            X
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="font-semibold">
                    <td colSpan={2} className="py-3 px-2">합계</td>
                    <td className="text-right py-3 px-2">{formatCurrency(totalValue)}</td>
                    <td className="text-right py-3 px-2">100%</td>
                    <td className={`text-right py-3 px-2 ${Math.abs(totalTargetPercent - 100) > 0.01 ? 'text-red-400' : 'text-green-400'}`}>
                      {totalTargetPercent.toFixed(1)}%
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <button
              onClick={calculateRebalance}
              className="w-full mt-4 bg-green-600 hover:bg-green-700 rounded py-3 font-semibold transition"
            >
              리밸런싱 계산하기
            </button>
          </section>
        )}

        {/* Results */}
        {showResults && results.length > 0 && (
          <section className="bg-zinc-800 rounded-lg p-4">
            <h2 className="text-lg font-semibold mb-4">리밸런싱 액션</h2>

            <div className="space-y-3">
              {results.map((result) => (
                <div
                  key={result.asset.id}
                  className={`p-4 rounded-lg ${
                    result.action === "BUY"
                      ? "bg-green-900/30 border border-green-700"
                      : result.action === "SELL"
                      ? "bg-red-900/30 border border-red-700"
                      : "bg-zinc-700/30 border border-zinc-600"
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-semibold">
                        {result.asset.name}
                        {result.asset.ticker && (
                          <span className="text-zinc-400 ml-2">({result.asset.ticker})</span>
                        )}
                      </div>
                      <div className="text-sm text-zinc-400 mt-1">
                        현재: {result.currentPercent.toFixed(1)}% → 목표: {result.asset.targetPercent}%
                        <span className={`ml-2 ${result.difference > 0 ? 'text-green-400' : result.difference < 0 ? 'text-red-400' : ''}`}>
                          ({result.difference > 0 ? '+' : ''}{result.difference.toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-lg font-bold ${
                        result.action === "BUY"
                          ? "text-green-400"
                          : result.action === "SELL"
                          ? "text-red-400"
                          : "text-zinc-400"
                      }`}>
                        {result.action === "BUY" && "매수"}
                        {result.action === "SELL" && "매도"}
                        {result.action === "HOLD" && "유지"}
                      </div>
                      {result.action !== "HOLD" && (
                        <div className="text-sm">
                          {formatCurrency(result.amount)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="mt-6 p-4 bg-zinc-700/50 rounded-lg">
              <h3 className="font-semibold mb-2">요약</h3>
              <div className="text-sm space-y-1">
                <div className="flex justify-between">
                  <span>총 매도 금액:</span>
                  <span className="text-red-400">
                    {formatCurrency(results.filter(r => r.action === "SELL").reduce((sum, r) => sum + r.amount, 0))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>총 매수 금액:</span>
                  <span className="text-green-400">
                    {formatCurrency(results.filter(r => r.action === "BUY").reduce((sum, r) => sum + r.amount, 0))}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Empty State */}
        {assets.length === 0 && (
          <div className="text-center py-12 text-zinc-500">
            <p className="text-lg mb-2">아직 추가된 자산이 없습니다</p>
            <p className="text-sm">위에서 자산을 추가하여 시작하세요</p>
          </div>
        )}
      </div>
    </div>
  );
}
