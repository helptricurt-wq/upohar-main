import React, { useState } from 'react';
import { CourierStats } from '../../types';
import { checkCustomerReliability } from '../../courierService';
import { SearchCode, PhoneCall, RefreshCw, Search, ShieldAlert, AlertCircle } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const CourierCheckerModule: React.FC = () => {
  const [checkPhone, setCheckPhone] = useState('');
  const [result, setResult] = useState<CourierStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleScan = async () => {
    if (!checkPhone || checkPhone.length < 10) {
      alert("Please enter a valid phone number.");
      return;
    }
    setIsLoading(true);
    setResult(null);
    setError(null);
    try {
      const data = await checkCustomerReliability(checkPhone);
      console.log('CourierCheckerModule result:', data);
      if (data) {
        setResult(data);
      } else {
        setError("Unable to fetch courier data. Please verify the phone number and try again.");
      }
    } catch (error) {
      console.error("Scan failed", error);
      setError("An unexpected system error occurred. Please contact support.");
    } finally {
      setIsLoading(false);
    }
  };

  const COLORS = ['#10b981', '#f43f5e']; // Emerald-500, Rose-500

  const chartData = result ? [
    { name: 'Successful', value: result.totalSuccess },
    { name: 'Cancelled', value: result.totalCancel }
  ] : [];

  return (
    <div className="max-w-[1600px] mx-auto space-y-12 animate-in fade-in duration-500">

      {/* Search Header */}
      <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm flex flex-col md:flex-row items-center gap-8">
        <div className="w-16 h-16 bg-slate-900 text-white rounded-3xl flex items-center justify-center shadow-2xl flex-shrink-0">
          <SearchCode className="w-8 h-8" />
        </div>
        <div className="flex-grow w-full md:w-auto">
          <div className="relative">
            <PhoneCall className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
            <input
              className="w-full pl-16 pr-8 py-6 bg-slate-50 border border-slate-100 rounded-3xl font-black text-lg outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all"
              placeholder="Enter Phone Number (e.g. 017...)"
              value={checkPhone}
              onChange={e => setCheckPhone(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleScan()}
            />
          </div>
        </div>
        <button
          onClick={handleScan}
          disabled={isLoading}
          className="w-full md:w-auto px-12 py-6 bg-rose-600 text-white rounded-3xl font-black uppercase text-xs tracking-widest hover:bg-rose-700 transition-all disabled:opacity-50 flex items-center justify-center gap-4 shadow-xl shadow-rose-600/20"
        >
          {isLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
          {isLoading ? 'Scanning...' : 'Search'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-8 py-6 rounded-[2rem] flex items-center gap-6 animate-in fade-in slide-in-from-top-4 shadow-sm">
          <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center flex-shrink-0">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black uppercase tracking-wider mb-1">Scan Failed</h4>
            <p className="text-sm font-medium opacity-90">{error}</p>
          </div>
        </div>
      )}

      {result ? (
        <div className="space-y-10 animate-in slide-in-from-bottom-6 duration-700">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-blue-50/50 border border-blue-100 p-8 rounded-[2.5rem] text-center">
              <p className="text-[11px] font-black text-blue-600 uppercase tracking-widest mb-2">Total Orders</p>
              <h4 className="text-4xl font-black text-blue-700 tracking-tighter">{result.totalOrders}</h4>
              <p className="text-[10px] font-bold text-blue-400 mt-2 uppercase tracking-wide">All Time</p>
            </div>
            <div className="bg-emerald-50/50 border border-emerald-100 p-8 rounded-[2.5rem] text-center">
              <p className="text-[11px] font-black text-emerald-600 uppercase tracking-widest mb-2">Successful</p>
              <h4 className="text-4xl font-black text-emerald-700 tracking-tighter">{result.totalSuccess}</h4>
              <p className="text-[10px] font-bold text-emerald-400 mt-2 uppercase tracking-wide">Delivered</p>
            </div>
            <div className="bg-rose-50/50 border border-rose-100 p-8 rounded-[2.5rem] text-center">
              <p className="text-[11px] font-black text-rose-600 uppercase tracking-widest mb-2">Cancelled</p>
              <h4 className="text-4xl font-black text-rose-700 tracking-tighter">{result.totalCancel}</h4>
              <p className="text-[10px] font-bold text-rose-400 mt-2 uppercase tracking-wide">Failed</p>
            </div>
            <div className="bg-purple-50/50 border border-purple-100 p-8 rounded-[2.5rem] text-center relative overflow-hidden">
              <p className="text-[11px] font-black text-purple-600 uppercase tracking-widest mb-2">Success Rate</p>
              <h4 className="text-4xl font-black text-purple-700 tracking-tighter">{Math.round(result.successRate)}%</h4>
              <div className="w-full h-1.5 bg-purple-200 mt-4 rounded-full overflow-hidden">
                <div className="h-full bg-purple-600 rounded-full" style={{ width: `${result.successRate}%` }}></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Courier Table */}
            <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between mb-8 bg-blue-600 p-5 rounded-2xl text-white">
                <span className="text-[10px] font-black uppercase tracking-widest w-1/3">Courier</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-center w-1/4">Total</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-center w-1/4">Success</span>
                <span className="text-[10px] font-black uppercase tracking-widest text-right w-1/4">Cancel</span>
              </div>
              <div className="space-y-2">
                {result.couriers && result.couriers.length > 0 ? (
                  result.couriers.map((courier, idx) => (
                    <div key={idx} className="flex items-center justify-between p-5 hover:bg-slate-50 transition-all rounded-2xl group border border-transparent hover:border-slate-100">
                      <div className="w-1/3 flex items-center gap-4">
                        {/* Logo placeholder if no logo provided from API, using generic naming logic to find logos */}
                        <div className="w-12 h-8 bg-white border border-slate-100 rounded-lg flex items-center justify-center p-1">
                          {courier.logo ? (
                            <img src={courier.logo} alt={courier.courier} className="w-full h-full object-contain" />
                          ) : (
                            <span className="text-[10px] font-black text-slate-700 uppercase break-all leading-none">{courier.courier}</span>
                          )}
                        </div>
                        {/* <span className="text-[11px] font-black text-slate-900 uppercase tracking-tight">{courier.courier}</span> */}
                      </div>
                      <span className="w-1/4 text-center text-sm font-black text-slate-700">{courier.total_orders}</span>
                      <span className="w-1/4 text-center text-sm font-black text-emerald-600">{courier.total_success}</span>
                      <span className="w-1/4 text-right text-sm font-black text-rose-600">{courier.total_cancel !== undefined ? courier.total_cancel : (courier.total_orders - courier.total_success)}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-center py-10 text-xs font-bold text-slate-400 uppercase tracking-widest">No detailed breakdown available</p>
                )}
              </div>
            </div>

            {/* Delivery Status Chart */}
            <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm flex flex-col">
              <h4 className="text-lg font-black text-slate-900 uppercase tracking-tight mb-8">Delivery Status</h4>
              <div className="flex-grow flex items-center justify-center relative">
                <div className="w-full h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={80}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} cornerRadius={10} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.2)', padding: '12px 20px' }}
                        itemStyle={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Center Stats */}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                    <span className="text-4xl font-black text-emerald-500 tracking-tighter">{result.totalSuccess}</span>
                    <div className="w-12 h-1 bg-slate-100 mx-auto my-1"></div>
                    <span className="text-xl font-black text-rose-500 tracking-tighter">{result.totalCancel}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        !isLoading && (
          <div className="text-center py-20 opacity-30">
            <ShieldAlert className="w-16 h-16 mx-auto text-slate-400 mb-6" />
            <p className="text-xs font-black uppercase tracking-[0.5em] text-slate-500">System standby. Waiting for secure input.</p>
          </div>
        )
      )}
    </div>
  );
};

export default CourierCheckerModule;
