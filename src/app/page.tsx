'use client';

import {useEffect,useMemo,useState} from 'react';
import {Building2,Download,UploadCloud,FileText} from 'lucide-react';
import {calculateFinancials,FinancialInput,getIndustryBenchmark,compareToBenchmark} from '@/lib/finance';

const money=(n:number,currency='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:0}).format(n);
const emptyInput:FinancialInput={year:new Date().getFullYear(),grossSales:0,returns:0,discounts:0,cogs:0,operatingExpenses:0,da:0,interestExpense:0,taxExpense:0,otherOperatingIncome:0,nonOperatingIncome:0,cash:0,receivables:0,inventory:0,otherCurrentAssets:0,ppe:0,otherNonCurrentAssets:0,payables:0,shortDebt:0,otherCurrentLiabilities:0,longDebt:0,otherNonCurrentLiabilities:0,shareCapital:0,retainedEarnings:0,otherEquity:0,operatingCashFlow:0,investingCashFlow:0,financingCashFlow:0,capex:0,beginningCash:0,debtServicePayments:0};

export default function Page(){
 const [company,setCompany]=useState('');
 const [industry,setIndustry]=useState('Manufacturing');
 const [currency,setCurrency]=useState('USD');
 const [input,setInput]=useState<FinancialInput>(emptyInput);
 const [uploadStatus,setUploadStatus]=useState<'idle'|'reading'|'matched'|'error'>('idle');
 const [uploadMessage,setUploadMessage]=useState('');
 const [extractedFields,setExtractedFields]=useState<Record<string,string>>({});
 const [pendingExtractedFields,setPendingExtractedFields]=useState<Partial<FinancialInput>>({});
 const [statementTypes,setStatementTypes]=useState<string[]>([]);
 const [pendingCompany,setPendingCompany]=useState('');
 const [pendingYear,setPendingYear]=useState<number|undefined>(undefined);
 const [pendingIndustry,setPendingIndustry]=useState('');
 const [workbookSheets,setWorkbookSheets]=useState<string[]>([]);
 const [workbookPeriods,setWorkbookPeriods]=useState<number[]>([]);
 const [workbookScale,setWorkbookScale]=useState('');
 const [uploadFile,setUploadFile]=useState<File|undefined>(undefined);

 useEffect(()=>{localStorage.removeItem('finhealth-live-analysis')},[]);

 const analysis=useMemo(()=>calculateFinancials(input),[input]);
 const benchmark=getIndustryBenchmark(industry);
 const statementCompleteness={
  income:[input.grossSales,input.cogs,input.operatingExpenses,input.da,input.interestExpense,input.taxExpense].filter(value=>value!==0).length,
  balance:[input.reportedTotalAssets,input.reportedTotalLiabilities,input.reportedTotalEquity,input.reportedCurrentAssets,input.reportedCurrentLiabilities].filter(value=>(value??0)!==0).length,
  cash:[input.operatingCashFlow,input.investingCashFlow,input.financingCashFlow,input.capex].filter(value=>value!==0).length
 };
 const reset=()=>{setCompany('');setIndustry('Manufacturing');setCurrency('USD');setInput({...emptyInput,year:new Date().getFullYear()});setExtractedFields({});setPendingExtractedFields({});setPendingCompany('');setPendingYear(undefined);setPendingIndustry('');setWorkbookSheets([]);setWorkbookPeriods([]);setWorkbookScale('');setUploadFile(undefined);setStatementTypes([]);setUploadStatus('idle');setUploadMessage('');localStorage.removeItem('finhealth-live-analysis')};
 const noFinancialData=Object.entries(input).every(([key,value])=>key==='year'||typeof value!=='number'||value===0);
 const money=(n:number|null)=>noFinancialData||n===null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:0}).format(n);
 const update=(key:keyof FinancialInput)=>(e:React.ChangeEvent<HTMLInputElement>)=>setInput(p=>({...p,[key]:Number.isFinite(e.target.valueAsNumber)?e.target.valueAsNumber:0}));
 const field=(key:keyof FinancialInput,label:string,help:string)=>{
  const rawValue=input[key];
  const value=typeof rawValue==='number'&&Number.isFinite(rawValue)&&rawValue!==0?rawValue:'';
  return <label className="text-sm"><span className="font-medium text-slate-700">{label}</span><span title={help} className="ml-1 text-slate-400 cursor-help">ⓘ</span><input type="number" step="any" value={value} onChange={update(key)} placeholder="0" className="mt-1.5 w-full border border-slate-200 rounded-lg px-3 py-2.5"/></label>;
 };

 const metricStatus=(name:string,display:string|null):{label:'Good'|'Average'|'Poor'|'Unavailable';className:string}=>{
  if(noFinancialData)return{label:'Unavailable',className:'bg-slate-100 text-slate-500'};
  if(display===null||display==='Unavailable')return{label:'Unavailable',className:'bg-slate-100 text-slate-500'};
  const numeric=Number(display.replace(/[^0-9.-]/g,''));
  if(!Number.isFinite(numeric))return{label:'Average',className:'bg-amber-50 text-amber-700'};
  let good=false, poor=false;
  if(name.includes('margin')||name.includes('Return')||name.includes('growth')){good=numeric>=5;poor=numeric<0}
  else if(name.includes('ratio')||name.includes('Coverage')){good=numeric>=1.2;poor=numeric<1}
  else if(name.includes('Debt')||name.includes('Liabilities')){good=numeric<=1;poor=numeric>2}
  else if(name.includes('cash')||name.includes('Cash')){good=numeric>=0;poor=numeric<0}
  else if(name.includes('Days')||name.includes('cycle')){good=numeric>=0&&numeric<60;poor=numeric>=90}
  else if(name.includes('turnover')){good=numeric>=1;poor=numeric<0.5}
  else good=numeric>=0;
  if(good)return{label:'Good',className:'bg-green-50 text-green-700'};
  if(poor)return{label:'Poor',className:'bg-red-50 text-red-700'};
  return{label:'Average',className:'bg-amber-50 text-amber-700'};
 };

 const pctText=(value:number|null)=>value===null?'Unavailable':`${value.toFixed(1)}%`;
 const keyRows:[string,string|null,string,string][]=[
  ['Net revenue',money(analysis.netRevenue),'Gross sales less returns and discounts','netRevenue'],
  ['Gross profit',money(analysis.grossProfit),'Net revenue less cost of goods sold','profit'],
  ['Operating profit',money(analysis.operatingProfit),'Gross profit after operating costs and depreciation','profit'],
  ['Net profit',money(analysis.netProfit),'Operating profit less interest and tax','profit'],
  ['EBIT',money(analysis.ebit),'Operating profit before interest and tax','profit'],
  ['EBITDA',money(analysis.ebitda),'EBIT plus depreciation and amortization','profit'],
  ['Gross margin',pctText(analysis.margins.gross),'Gross profit divided by net revenue','margin'],
  ['Operating margin',pctText(analysis.margins.operating),'Operating profit divided by net revenue','margin'],
  ['Net margin',pctText(analysis.margins.net),'Net profit divided by net revenue','margin'],
  ['EBITDA margin',pctText(analysis.margins.ebitda),'EBITDA divided by net revenue','margin'],
  ['Current assets',money(analysis.currentAssets),'Assets convertible within one year','value'],
  ['Current liabilities',money(analysis.currentLiabilities),'Obligations due within one year','value'],
  ['Total assets',money(analysis.totalAssets),'Combined current and non-current assets','value'],
  ['Total liabilities',money(analysis.totalLiabilities),'Combined current and non-current liabilities','Debt'],
  ['Working capital',money(analysis.workingCapital),'Current assets less current liabilities','value'],
  ['Free cash flow',money(analysis.freeCashFlow),'Operating cash flow less capital expenditure','Cash flow'],
  ['Net change in cash',money(analysis.netChangeCash),'Operating, investing, and financing cash flows combined','Cash flow'],
  ['Ending cash',money(analysis.endingCash),'Beginning cash plus net change in cash','Cash flow'],
  ['Current ratio',analysis.ratios.current===null?'Unavailable':analysis.ratios.current.toFixed(2)+'x','Current assets divided by current liabilities','Current ratio'],
  ['Quick ratio',analysis.ratios.quick===null?'Unavailable':analysis.ratios.quick.toFixed(2)+'x','Cash and receivables divided by current liabilities','Quick ratio'],
  ['Debt-to-equity',analysis.ratios.debtToEquity===null?'Unavailable':analysis.ratios.debtToEquity.toFixed(2)+'x','Interest-bearing debt divided by equity','Debt'],
  ['Liabilities-to-assets',pctText(analysis.ratios.liabilitiesToAssets===null?null:analysis.ratios.liabilitiesToAssets*100),'Total liabilities divided by total assets','Liabilities'],
  ['Equity ratio',pctText(analysis.ratios.equityRatio===null?null:analysis.ratios.equityRatio*100),'Shareholders’ equity divided by total assets','value'],
  ['Interest coverage',analysis.ratios.interestCoverage===null?'Unavailable':analysis.ratios.interestCoverage.toFixed(2)+'x','EBIT divided by interest expense','Interest coverage'],
  ['Debt service coverage ratio',analysis.ratios.debtServiceCoverage===null?'Unavailable':analysis.ratios.debtServiceCoverage.toFixed(2)+'x','Operating profit divided by total principal and interest payments','DSCR'],
  ['Return on assets',pctText(analysis.ratios.returnOnAssets),'Net profit divided by average or closing assets','ROA'],
  ['Return on equity',pctText(analysis.ratios.returnOnEquity),'Net profit divided by average or closing equity','ROE'],
  ['Asset turnover',analysis.ratios.assetTurnover===null?'Unavailable':analysis.ratios.assetTurnover.toFixed(2)+'x','Net revenue divided by average assets','turnover'],
  ['Inventory turnover',analysis.ratios.inventoryTurnover===null?'Unavailable':analysis.ratios.inventoryTurnover.toFixed(2)+'x','COGS divided by average inventory','turnover'],
  ['Receivables turnover',analysis.ratios.receivablesTurnover===null?'Unavailable':analysis.ratios.receivablesTurnover.toFixed(2)+'x','Net revenue divided by average receivables','turnover'],
  ['Days sales outstanding',analysis.ratios.dso===null?'Unavailable':analysis.ratios.dso.toFixed(1)+' days','365 divided by receivables turnover','DSO'],
  ['Days inventory outstanding',analysis.ratios.dio===null?'Unavailable':analysis.ratios.dio.toFixed(1)+' days','365 divided by inventory turnover','DIO'],
  ['Days payable outstanding',analysis.ratios.dpo===null?'Unavailable':analysis.ratios.dpo.toFixed(1)+' days','365 divided by payable turnover','DPO'],
  ['Cash conversion cycle',analysis.ratios.ccc===null?'Unavailable':analysis.ratios.ccc.toFixed(1)+' days','DSO plus DIO less DPO','cycle'],
  ['Revenue growth',pctText(analysis.growth.revenue),'Current revenue minus prior revenue, divided by prior revenue','growth'],
  ['Gross profit growth',pctText(analysis.growth.grossProfit),'Gross profit change from prior period','growth'],
  ['Operating profit growth',pctText(analysis.growth.operatingProfit),'Operating profit change from prior period','growth'],
  ['Net profit growth',pctText(analysis.growth.netProfit),'Net profit change from prior period','growth'],
  ['Asset growth',pctText(analysis.growth.assets),'Total asset change from prior period','growth'],
  ['Liability growth',pctText(analysis.growth.liabilities),'Total liability change from prior period','growth'],
  ['Operating cash flow growth',pctText(analysis.growth.operatingCashFlow),'Operating cash-flow change from prior period','Cash flow growth']
 ];

 const benchmarkRows:[string,number|null,[number,number],string,boolean][]=[
  ['Net profit margin',analysis.margins.net,benchmark.netMargin,'Net profit ÷ net revenue × 100',false],
  ['Operating profit margin',analysis.margins.operating,benchmark.operatingMargin,'Operating profit ÷ net revenue × 100',false],
  ['Current ratio',analysis.ratios.current,benchmark.currentRatio,'Current assets ÷ current liabilities',false],
  ['Debt-to-equity',analysis.ratios.debtToEquity,benchmark.debtToEquity,'Interest-bearing debt ÷ shareholders’ equity',true],
  ['Interest coverage',analysis.ratios.interestCoverage,benchmark.interestCoverage,'EBIT ÷ interest expense',false],
  ['Operating cash flow margin',analysis.ratios.operatingCashFlowMargin,benchmark.operatingCashFlowMargin,'Operating cash flow ÷ net revenue × 100',false]
 ];

 const handleStatementUpload=async(file?:File,selectedYear?:number)=>{
  if(!file)return;
  setUploadFile(file);
  setUploadStatus('reading'); setUploadMessage(`Reading ${file.name}…`); setStatementTypes([]);
  setInput({...emptyInput,year:new Date().getFullYear()});
  setCompany('');setIndustry('Other');
  setPendingExtractedFields({});setExtractedFields({});setPendingCompany('');setPendingYear(undefined);setPendingIndustry('');setWorkbookSheets([]);setWorkbookPeriods([]);setWorkbookScale('');
  try{
   const form=new FormData();form.append('file',file);if(selectedYear)form.append('year',String(selectedYear));
   const response=await fetch('/api/parse-statements',{method:'POST',body:form});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'The statement could not be read');
   const fields=result.fields as Partial<FinancialInput>;
   const displayFields=Object.entries(fields).reduce<Record<string,string>>((all,[key,value])=>{all[key]=typeof value==='number'?value.toLocaleString():String(value);return all},{});
   setExtractedFields(displayFields);
   setPendingExtractedFields(fields);
   setStatementTypes(Array.isArray(result.statementTypes)?result.statementTypes:[]);
   const count=Object.keys(fields).length;
   setUploadStatus(count?'matched':'error');
   setUploadMessage(count?`${count} financial fields matched from ${file.name}. Choose whether to use each value before it affects the analysis.`:`No recognized financial labels were found in ${file.name}.`);
   const detectedCompany=typeof result.companyName==='string'?result.companyName.trim():'';
   setPendingCompany(detectedCompany);
   setPendingYear(typeof result.year==='number'?result.year:undefined);
   setPendingIndustry(typeof result.industry==='string'?result.industry:'');
   setWorkbookSheets(Array.isArray(result.sheets)?result.sheets:[]);
   setWorkbookPeriods(Array.isArray(result.periods)?result.periods:[]);
   setWorkbookScale(typeof result.scale==='string'?result.scale:'');
  }catch(error){setUploadStatus('error');setUploadMessage(error instanceof Error?error.message:'The uploaded statement could not be analyzed')}
 };

 const chartData=[
  {name:'Revenue',value:analysis.netRevenue},
  {name:'Gross profit',value:analysis.grossProfit},
  {name:'Operating profit',value:analysis.operatingProfit},
  {name:'Net profit',value:analysis.netProfit}
 ];
 const cashData=[
  {name:'Operating',value:input.operatingCashFlow},
  {name:'Investing',value:input.investingCashFlow},
  {name:'Financing',value:input.financingCashFlow},
  {name:'Net change',value:analysis.netChangeCash}
 ];
 const downloadCsv=()=>{
  const rows:(string|number)[][]=[
   ['Company',company||'Unnamed company'],['Industry',industry],['Reporting year',input.year],['Currency',currency],['',''],
   ['Raw financial input','Value'],
   ...Object.entries(input).map(([key,value])=>[key,typeof value==='number'?value:''] as [string,string|number]),['',''],
   ['Calculated metric','Value'],
   ['Net revenue',analysis.netRevenue],['Gross profit',analysis.grossProfit],['Operating profit',analysis.operatingProfit],['Net profit',analysis.netProfit],['EBIT',analysis.ebit],['EBITDA',analysis.ebitda],['Total assets',analysis.totalAssets],['Total liabilities',analysis.totalLiabilities],['Total equity',analysis.totalEquity],['Working capital',analysis.workingCapital],['Free cash flow',analysis.freeCashFlow],['Net change in cash',analysis.netChangeCash],['ROE',analysis.ratios.returnOnEquity??''],['ROA',analysis.ratios.returnOnAssets??''],['Inventory turnover',analysis.ratios.inventoryTurnover??''],['DSCR',analysis.ratios.debtServiceCoverage??''],['Debt-to-equity',analysis.ratios.debtToEquity??''],['Current ratio',analysis.ratios.current??''],['Cash ratio',analysis.ratios.cash??'']
  ];
  const csv=rows.map(row=>row.map(cell=>`"${String(cell).replace(/"/g,'""')}"`).join(',')).join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=`${(company||'company-financial-analysis').replace(/[^a-z0-9]+/gi,'-').toLowerCase()}.csv`;link.click();URL.revokeObjectURL(url);
 };
 const acceptAllExtracted=()=>{
  setInput(previous=>({...previous,...pendingExtractedFields, ...(pendingYear?{year:pendingYear}:{})}));
  if(pendingCompany)setCompany(pendingCompany);
  if(pendingIndustry)setIndustry(pendingIndustry);
  setPendingExtractedFields({});setExtractedFields({});setPendingCompany('');setPendingYear(undefined);setPendingIndustry('');
  setUploadStatus('matched');setUploadMessage('All reviewed extracted values were accepted and included in the calculation.');
 };
 const rejectAllExtracted=()=>{
  setPendingExtractedFields({});setExtractedFields({});setPendingCompany('');setPendingYear(undefined);setPendingIndustry('');
  setUploadStatus('idle');setUploadMessage('Extracted values rejected. Existing manual values were not changed.');
 };
 const acceptExtractedKey=(key:string)=>{
  const value=pendingExtractedFields[key as keyof FinancialInput];
  if(typeof value==='number')setInput(previous=>({...previous,[key]:value}));
  setExtractedFields(previous=>{const next={...previous};delete next[key];return next});
  setPendingExtractedFields(previous=>{const next={...previous};delete next[key as keyof FinancialInput];return next});
 };
 const rejectExtractedKey=(key:string)=>{
  setExtractedFields(previous=>{const next={...previous};delete next[key];return next});
  setPendingExtractedFields(previous=>{const next={...previous};delete next[key as keyof FinancialInput];return next});
 };
 const interpretationCards=[
  {title:'Profitability interpretation',tone:analysis.netProfit>0?'text-green-700':'text-amber-700',meaning:analysis.margins.net===null?'Net profitability cannot be assessed because revenue or profit is unavailable.':analysis.margins.net>=10?`The company retained ${analysis.margins.net.toFixed(1)}% of net revenue as profit, indicating strong operating and cost control for this data set.`:analysis.margins.net>=5?`The company retained ${analysis.margins.net.toFixed(1)}% of net revenue as profit, indicating a moderate profit margin with room to improve pricing or costs.`:analysis.margins.net>=0?`The company retained only ${analysis.margins.net.toFixed(1)}% of net revenue as profit, so a small change in sales or costs could materially affect earnings.`:`The company reported a net loss of ${analysis.margins.net.toFixed(1)}% of net revenue. Revenue is not yet covering the full cost base.`,detail:`ROE is ${pctText(analysis.ratios.returnOnEquity)} and ROA is ${pctText(analysis.ratios.returnOnAssets)}. ROE shows the return produced for owners’ equity; ROA shows how effectively total assets generate profit.`},
  {title:'Liquidity and working capital',tone:analysis.workingCapital>=0?'text-green-700':'text-amber-700',meaning:analysis.ratios.current===null?'Short-term liquidity cannot be assessed because current assets or current liabilities are unavailable.':analysis.ratios.current>=1.5?`The current ratio of ${analysis.ratios.current.toFixed(2)}x indicates that current assets cover short-term obligations, with a moderate liquidity cushion.`:analysis.ratios.current>=1?`The current ratio of ${analysis.ratios.current.toFixed(2)}x shows limited short-term coverage. Timing of collections and payments will be important.`:`The current ratio of ${analysis.ratios.current.toFixed(2)}x means current liabilities exceed current assets, indicating potential near-term cash pressure.`,detail:`Working capital is ${money(analysis.workingCapital)}. Positive working capital provides a short-term operating cushion; negative working capital can require outside funding or tighter collection and payment control.`},
  {title:'Cash flow and debt coverage',tone:analysis.freeCashFlow>=0?'text-green-700':'text-amber-700',meaning:analysis.freeCashFlow>=0?`Free cash flow is ${money(analysis.freeCashFlow)}, meaning cash from operations appears sufficient to cover the reported capital expenditure.`:`Free cash flow is ${money(analysis.freeCashFlow)}. Operations did not generate enough cash to fully cover capital expenditure, so other funding or cost control may be needed.`,detail:analysis.ratios.debtToEquity===null||analysis.ratios.interestCoverage===null||analysis.ratios.debtServiceCoverage===null?`Debt interpretation is partially unavailable. Debt-to-equity is ${analysis.ratios.debtToEquity===null?'unavailable':analysis.ratios.debtToEquity.toFixed(2)+'x'}, interest coverage is ${analysis.ratios.interestCoverage===null?'unavailable':analysis.ratios.interestCoverage.toFixed(2)+'x'}, and DSCR is ${analysis.ratios.debtServiceCoverage===null?'unavailable':analysis.ratios.debtServiceCoverage.toFixed(2)+'x'}. Add explicit debt payments and complete debt data for a fuller conclusion.`:`Debt-to-equity is ${analysis.ratios.debtToEquity.toFixed(2)}x, interest coverage is ${analysis.ratios.interestCoverage.toFixed(2)}x, and DSCR is ${analysis.ratios.debtServiceCoverage.toFixed(2)}x. These indicate how much leverage and cash coverage the company has relative to interest and principal obligations.`}
 ];

 return <main className="min-h-screen bg-slate-50 text-slate-900">
  <header className="bg-white border-b border-slate-200"><div className="max-w-[1180px] mx-auto px-5 h-16 flex items-center justify-between"><div className="flex items-center gap-3"><div className="w-9 h-9 rounded-lg bg-blue-600 text-white grid place-items-center"><Building2 size={19}/></div><div><div className="font-bold">FinHealth Analyzer</div><div className="text-xs text-slate-400">Financial calculator</div></div></div><div className="flex items-center gap-2"><button disabled={noFinancialData} onClick={downloadCsv} className="inline-flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-sm disabled:opacity-40"><Download size={15}/>Export CSV</button><button onClick={reset} className="px-3 py-2 border border-slate-200 rounded-lg text-sm">Clear all data</button></div></div></header>

  <div className="max-w-[1180px] mx-auto px-5 py-8">
   <div className="mb-6"><p className="text-sm font-semibold text-blue-600">Company analysis</p><h1 className="text-2xl md:text-3xl font-bold mt-1">Enter financial figures</h1><p className="text-sm text-slate-500 mt-2">Upload a statement or provide known values. Extracted figures remain pending until you accept them.</p></div>

   <div className="card p-4 mb-5"><div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"><div className="flex items-start gap-3"><div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 grid place-items-center"><FileText size={18}/></div><div><h2 className="font-semibold">Analyze an uploaded statement</h2><p className="text-xs text-slate-500 mt-1">PDF, image, Excel, CSV, TXT, or JSON · processed locally</p></div></div><label className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold cursor-pointer"><UploadCloud size={16}/><span>Upload statement</span><input className="hidden" type="file" accept=".pdf,.xlsx,.xls,.csv,.tsv,.txt,.json,.png,.jpg,.jpeg,.webp,.bmp" onChange={e=>handleStatementUpload(e.target.files?.[0])}/></label></div>{uploadStatus!=='idle'&&<div className={`mt-3 text-sm ${uploadStatus==='matched'?'text-green-700':uploadStatus==='error'?'text-red-700':'text-slate-600'}`}>{uploadMessage}</div>}{statementTypes.length>0&&<div className="mt-3 flex flex-wrap gap-2">{statementTypes.map(type=><span key={type} className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{type}</span>)}</div>}{Object.keys(extractedFields).length>0&&<div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/40 p-3"><div className="flex flex-wrap items-center justify-between gap-3 mb-3"><p className="text-xs font-semibold text-slate-700">Extracted values — review before analysis</p><div className="flex gap-2"><button type="button" onClick={rejectAllExtracted} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Reject all</button><button type="button" onClick={acceptAllExtracted} className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white">Use all</button></div></div><div className="grid grid-cols-1 md:grid-cols-2 gap-2">{Object.entries(extractedFields).map(([key,value])=><div className="flex items-center justify-between gap-3 rounded bg-white border border-slate-200 px-3 py-2" key={key}><div className="min-w-0"><div className="text-[10px] text-slate-400 truncate">{key}</div><div className="text-sm font-semibold">{value}</div></div><div className="flex shrink-0 gap-1"><button type="button" onClick={()=>rejectExtractedKey(key)} className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600">Reject</button><button type="button" onClick={()=>acceptExtractedKey(key)} className="rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white">Use</button></div></div>)}</div></div>}{pendingCompany&&<div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2"><div><p className="text-[10px] text-slate-500">Detected company</p><p className="text-sm font-semibold">{pendingCompany}</p></div><div className="flex gap-2"><button type="button" onClick={()=>setPendingCompany('')} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs">Reject</button><button type="button" onClick={()=>{setCompany(pendingCompany);setPendingCompany('')}} className="rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white">Use name</button></div></div>} {(pendingYear||pendingIndustry)&&<div className="mt-3 grid sm:grid-cols-2 gap-2"><div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2"><div><p className="text-[10px] text-slate-500">Detected reporting year</p><p className="text-sm font-semibold">{pendingYear??'Not detected'}</p></div><div className="flex gap-1"><button type="button" onClick={()=>setPendingYear(undefined)} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs">Reject</button><button type="button" onClick={()=>pendingYear&&setInput(previous=>({...previous,year:pendingYear}))||setPendingYear(undefined)} className="rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white">Use</button></div></div><div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2"><div><p className="text-[10px] text-slate-500">Detected industry</p><p className="text-sm font-semibold">{pendingIndustry||'Not detected'}</p></div><div className="flex gap-1"><button type="button" onClick={()=>setPendingIndustry('')} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs">Reject</button><button type="button" onClick={()=>{if(pendingIndustry)setIndustry(pendingIndustry);setPendingIndustry('')}} className="rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white">Use</button></div></div></div>}
 </div>

   <div className="grid lg:grid-cols-[380px_1fr] gap-5 items-start">
    <section className="card p-5 sticky top-5">
     <h2 className="font-semibold mb-4">Company and financial data</h2>
     <div className="grid gap-4">
      <label className="text-sm"><span className="font-medium">Company name</span><input value={company} onChange={e=>setCompany(e.target.value)} placeholder="Company name" className="mt-1.5 w-full border border-slate-200 rounded-lg px-3 py-2.5"/></label>
      <div className="grid grid-cols-2 gap-3"><label className="text-sm"><span className="font-medium">Industry</span><select value={industry} onChange={e=>setIndustry(e.target.value)} className="mt-1.5 w-full border border-slate-200 rounded-lg px-3 py-2.5"><option>Manufacturing</option><option>Retail</option><option>Wholesale</option><option>Technology</option><option>Professional services</option><option>Construction</option><option>Transportation and logistics</option><option>Hospitality</option><option>Other</option></select></label><label className="text-sm"><span className="font-medium">Currency</span><select value={currency} onChange={e=>setCurrency(e.target.value)} className="mt-1.5 w-full border border-slate-200 rounded-lg px-3 py-2.5"><option>USD</option><option>CAD</option><option>EUR</option><option>GBP</option><option>AUD</option><option>JPY</option></select></label></div>
      <div className="grid grid-cols-2 gap-3">{field('year','Reporting year','Financial reporting period')}{field('grossSales','Net sales revenue','Sales after normal returns and discounts')}</div>
      <div className="grid grid-cols-2 gap-3">{field('cogs','Cost of goods sold','Direct cost of producing or selling goods')}{field('operatingExpenses','Operating expenses','Selling and administrative expenses')}</div>
      <div className="grid grid-cols-2 gap-3">{field('da','Depreciation & amortization','Optional non-cash operating charge')}{field('interestExpense','Interest expense','Cost of debt borrowing')}</div>
      <div className="grid grid-cols-2 gap-3">{field('taxExpense','Income tax expense','Tax expense for the period')}{field('operatingCashFlow','Operating cash flow','Cash generated from operations')}</div>
      <div className="grid grid-cols-2 gap-3">{field('reportedCurrentAssets','Current assets','Assets convertible within one year')}{field('reportedCurrentLiabilities','Current liabilities','Obligations due within one year')}</div>
      <div className="grid grid-cols-2 gap-3">{field('reportedTotalAssets','Total assets','Current and non-current assets')}{field('reportedTotalLiabilities','Total liabilities','Current and non-current liabilities')}</div>
      <div className="grid grid-cols-2 gap-3">{field('reportedTotalEquity','Total equity','Shareholders’ or owners’ equity')}{field('reportedInterestBearingDebt','Interest-bearing debt','Short-term plus long-term debt')}</div>
      <div className="grid grid-cols-2 gap-3">{field('capex','Capital expenditure','Cash invested in long-term assets')}{field('priorRevenue','Prior-year revenue','Optional; used for revenue growth')}</div>
      <div className="grid grid-cols-1 gap-3">{field('debtServicePayments','Total debt payments','Principal and interest payments due for the period; required for DSCR')}</div>
     </div>
    </section>

    <section className="space-y-5">
     <div className="card p-5"><div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">Analysis for</p><h2 className="text-xl font-bold">{company||'Unnamed company'}</h2><p className="text-sm text-slate-500 mt-1">{industry} · {input.year}</p></div><div className={`px-3 py-1.5 rounded-full text-xs font-semibold ${analysis.balanceMismatch===0?'bg-green-50 text-green-700':'bg-amber-50 text-amber-700'}`}>{analysis.balanceMismatch===0?'Balance sheet balanced':'Balance sheet mismatch'}</div></div>
      <div className="grid md:grid-cols-3 gap-3 mt-5"><div className="rounded-lg border border-slate-200 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Profitability</p><div className="mt-3 space-y-2 text-sm"><div className="flex justify-between gap-2"><span>ROE</span><strong>{pctText(analysis.ratios.returnOnEquity)}</strong></div><div className="flex justify-between gap-2"><span>ROA</span><strong>{pctText(analysis.ratios.returnOnAssets)}</strong></div><div className="flex justify-between gap-2"><span>Inventory turnover</span><strong>{analysis.ratios.inventoryTurnover===null?'Unavailable':analysis.ratios.inventoryTurnover.toFixed(2)+'x'}</strong></div></div></div><div className="rounded-lg border border-slate-200 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cash &amp; Liquidity</p><div className="mt-3 space-y-2 text-sm"><div className="flex justify-between gap-2"><span>Free cash flow</span><strong>{money(analysis.freeCashFlow)}</strong></div><div className="flex justify-between gap-2"><span>Cash ratio</span><strong>{analysis.ratios.cash===null?'Unavailable':analysis.ratios.cash.toFixed(2)+'x'}</strong></div><div className="flex justify-between gap-2"><span>Current ratio</span><strong>{analysis.ratios.current===null?'Unavailable':analysis.ratios.current.toFixed(2)+'x'}</strong></div></div></div><div className="rounded-lg border border-slate-200 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Debt &amp; Leverage</p><div className="mt-3 space-y-2 text-sm"><div className="flex justify-between gap-2"><span>DSCR</span><strong>{analysis.ratios.debtServiceCoverage===null?'Unavailable':analysis.ratios.debtServiceCoverage.toFixed(2)+'x'}</strong></div><div className="flex justify-between gap-2"><span>Debt-to-equity</span><strong>{analysis.ratios.debtToEquity===null?'Unavailable':analysis.ratios.debtToEquity.toFixed(2)+'x'}</strong></div><div className="flex justify-between gap-2"><span>Interest coverage</span><strong>{analysis.ratios.interestCoverage===null?'Unavailable':analysis.ratios.interestCoverage.toFixed(2)+'x'}</strong></div></div></div></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">{keyRows.map(([name,value,help])=>{const status=metricStatus(name,value);return <div className="rounded-lg bg-slate-50 border border-slate-100 p-3" key={name}><div className="flex justify-between gap-2"><p className="text-xs text-slate-500" title={help}>{name} ⓘ</p><span className={`h-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${status.className}`}>{status.label}</span></div><p className="font-bold text-lg mt-2">{value}</p></div>})}</div>

      <div className="grid grid-cols-3 gap-3 mt-4">{[
       ['Income statement',statementCompleteness.income,6],
       ['Balance sheet',statementCompleteness.balance,5],
       ['Cash flow',statementCompleteness.cash,4]
      ].map(([label,count,total])=>{const complete=Number(count)===Number(total);return <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2" key={String(label)}><p className="text-[11px] text-slate-500">{label}</p><p className={`mt-1 text-sm font-semibold ${complete?'text-green-700':'text-amber-700'}`}>{complete?'Complete':`${count}/${total} fields`}</p></div>})}</div>

      {(workbookSheets.length>0||workbookPeriods.length>0||workbookScale)&&<div className="mt-4 rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-600 mb-2">Workbook source</p><div className="grid sm:grid-cols-3 gap-2 text-xs"><div><span className="text-slate-400">Sheets:</span> <strong>{workbookSheets.join(', ')||'Not detected'}</strong></div><div><span className="text-slate-400">Periods:</span> <strong>{workbookPeriods.join(', ')||'Not detected'}</strong></div><div><span className="text-slate-400">Units:</span> <strong>{workbookScale||'Reported units'}</strong></div></div></div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Net revenue</p><p className="text-xs text-slate-500 mt-1">Gross sales less returns and discounts</p><p className="mt-3 text-sm font-bold">{money(analysis.netRevenue)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Gross profit</p><p className="text-xs text-slate-500 mt-1">Net revenue less cost of goods sold</p><p className="mt-3 text-sm font-bold">{money(analysis.grossProfit)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Operating profit</p><p className="text-xs text-slate-500 mt-1">Gross profit after operating costs and depreciation</p><p className="mt-3 text-sm font-bold">{money(analysis.operatingProfit)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Net profit</p><p className="text-xs text-slate-500 mt-1">Operating profit less interest and tax</p><p className="mt-3 text-sm font-bold">{money(analysis.netProfit)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">EBIT</p><p className="text-xs text-slate-500 mt-1">Operating profit before interest and tax</p><p className="mt-3 text-sm font-bold">{money(analysis.ebit)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">EBITDA</p><p className="text-xs text-slate-500 mt-1">EBIT plus depreciation and amortization</p><p className="mt-3 text-sm font-bold">{money(analysis.ebitda)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Current assets</p><p className="text-xs text-slate-500 mt-1">Assets convertible within one year</p><p className="mt-3 text-sm font-bold">{money(analysis.currentAssets)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Current liabilities</p><p className="text-xs text-slate-500 mt-1">Obligations due within one year</p><p className="mt-3 text-sm font-bold">{money(analysis.currentLiabilities)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Total assets</p><p className="text-xs text-slate-500 mt-1">Combined current and non-current assets</p><p className="mt-3 text-sm font-bold">{money(analysis.totalAssets)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Total liabilities</p><p className="text-xs text-slate-500 mt-1">Combined current and non-current liabilities</p><p className="mt-3 text-sm font-bold">{money(analysis.totalLiabilities)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Working capital</p><p className="text-xs text-slate-500 mt-1">Current assets less current liabilities</p><p className="mt-3 text-sm font-bold">{money(analysis.workingCapital)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Free cash flow</p><p className="text-xs text-slate-500 mt-1">Operating cash flow less capital expenditure</p><p className="mt-3 text-sm font-bold">{money(analysis.freeCashFlow)}</p></div>
       <div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Net change in cash</p><p className="text-xs text-slate-500 mt-1">Operating, investing, and financing cash flows combined</p><p className="mt-3 text-sm font-bold">{money(analysis.netChangeCash)}</p></div>
      </div>
     </div>

     <div className="card p-5"><h2 className="font-semibold mb-1">Formula calculation</h2><p className="text-xs text-slate-500 mb-4">All results use the available statement figures and preserve unavailable values.</p><div className="grid md:grid-cols-2 gap-3"><div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Return on Equity (ROE)</p><p className="text-xs text-slate-500 mt-1">Net profit ÷ shareholder equity × 100</p><p className="mt-3 text-sm">{money(analysis.netProfit)} ÷ {money(analysis.totalEquity)} = <strong>{pctText(analysis.ratios.returnOnEquity)}</strong></p></div><div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Return on Assets (ROA)</p><p className="text-xs text-slate-500 mt-1">Net profit ÷ {input.openingAssets===undefined?'total assets':'average assets'} × 100</p><p className="mt-3 text-sm">{money(analysis.netProfit)} ÷ {money(input.openingAssets===undefined?analysis.totalAssets:(analysis.totalAssets+(input.openingAssets??0))/2)} = <strong>{pctText(analysis.ratios.returnOnAssets)}</strong></p></div><div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Inventory Turnover</p><p className="text-xs text-slate-500 mt-1">COGS ÷ average inventory</p><p className="mt-3 text-sm">{money(input.cogs)} ÷ {input.openingInventory===undefined?'not available':money((input.inventory+(input.openingInventory??0))/2)} = <strong>{analysis.ratios.inventoryTurnover===null?'Unavailable':analysis.ratios.inventoryTurnover.toFixed(2)+'x'}</strong></p></div><div className="rounded-lg border border-slate-200 p-4"><p className="text-sm font-semibold">Debt Service Coverage Ratio (DSCR)</p><p className="text-xs text-slate-500 mt-1">Operating income ÷ total debt payments</p><p className="mt-3 text-sm">{money(analysis.operatingProfit)} ÷ {money(input.debtServicePayments??0)} = <strong>{analysis.ratios.debtServiceCoverage===null?'Unavailable':analysis.ratios.debtServiceCoverage.toFixed(2)+'x'}</strong></p></div></div></div>

     <div className="card p-5"><h2 className="font-semibold mb-3">Industry benchmark comparison</h2><p className="text-xs text-slate-500 mb-4">Illustrative ranges for {industry}. They are configurable reference points, not verified external industry averages.</p><div className="grid md:grid-cols-2 gap-3">{benchmarkRows.map(([name,value,range,formula,lower])=>{const result=compareToBenchmark(value,range,lower);const favorable=result.label==='Within reference range';return <div className="border border-slate-200 rounded-lg p-4" key={name}><div className="flex justify-between gap-2"><span className="text-sm font-medium">{name}</span><span className={`text-xs font-semibold ${value===null?'text-slate-400':favorable?'text-green-700':'text-amber-700'}`}>{result.label}</span></div><div className="text-xs text-slate-500 mt-2">Formula: {formula}</div><div className="text-sm mt-2"><strong>{value===null?'Unavailable':value.toFixed(2)}</strong> · Reference {range[0]}–{range[1]}</div><p className="text-xs text-slate-400 mt-2">{result.description}</p></div>})}</div></div>

     <div className="card p-5"><h2 className="font-semibold mb-3">Analysis explanation</h2><div className="space-y-3">{analysis.insights.map((text,i)=><p className="text-sm leading-6 border-l-2 border-blue-400 pl-3" key={i}>{text}</p>)}</div>{analysis.balanceMismatch!==0&&<p className="mt-4 text-sm text-amber-800 bg-amber-50 rounded-lg p-3">Balance mismatch: assets differ from liabilities plus equity by {money(Math.abs(analysis.balanceMismatch))}. Complete or correct the balance-sheet figures before relying on solvency ratios.</p>}</div>
    </section>
   </div>

   <div className="mt-8">{/* <button className="w-full px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold shadow-md flex items-center justify-center gap-2"><Download size={16}/> Download analysis report</button> */}</div>

   <div className="mt-8">
    <div className="card p-5"><h2 className="font-semibold mb-3">Overall analysis</h2><p className="text-sm leading-6 text-slate-700">{noFinancialData?'Enter financial information to generate an analysis. No profitability, liquidity, leverage, or cash-flow conclusions are available until supporting figures are provided.':<>{company||'This company'} is {analysis.netProfit>=0?'profitable on a net-income basis':'reporting a net loss'}. Net margin is {analysis.margins.net===null?'unavailable':`${analysis.margins.net.toFixed(1)}%`} and working capital is {money(analysis.workingCapital)}. {analysis.ratios.current===null?'Current liquidity cannot be assessed without current asset and liability totals.':analysis.ratios.current>=1.2?'The current ratio suggests adequate short-term coverage.':'The current ratio indicates potential short-term pressure.'} {analysis.ratios.debtToEquity===null?'Debt leverage is unavailable.':analysis.ratios.debtToEquity<=1.5?'Interest-bearing debt is within a generally manageable range.':'Debt is high relative to equity and may increase financial risk.'} {analysis.freeCashFlow>=0?'Free cash flow is positive, supporting investment and debt flexibility.':'Free cash flow is negative, indicating that operations may not fully fund capital expenditures.'}</>}</p></div>
   </div>

   <div className="mt-8">
    <div className="card p-5"><h2 className="font-semibold mb-3">Detailed interpretation</h2>{noFinancialData?<p className="text-sm text-slate-600">Enter accepted financial information to generate category-specific interpretations.</p>:<div className="grid md:grid-cols-3 gap-3">{interpretationCards.map(card=><div className="rounded-lg border border-slate-200 p-4" key={card.title}><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{card.title}</p><p className={`mt-3 text-sm font-semibold ${card.tone}`}>{card.meaning}</p><p className="mt-3 text-xs leading-5 text-slate-600">{card.detail}</p></div>)}</div>}<div className="mt-4"><h3 className="text-sm font-semibold mb-3">Key findings and recommended actions</h3>{analysis.insights.map((text,i)=><p className="text-sm leading-6 border-l-2 border-blue-400 pl-3 mb-2" key={i}>{text}</p>)}</div>{analysis.recommendations.length>0&&<div className="mt-4 grid md:grid-cols-2 gap-3">{analysis.recommendations.map((recommendation,i)=><div className="rounded-lg bg-slate-50 border border-slate-100 p-3" key={i}><p className="text-sm font-semibold">{recommendation.title} · {recommendation.priority} priority</p><p className="mt-1 text-xs text-slate-600">Evidence: {recommendation.evidence}</p><p className="mt-1 text-xs text-slate-700">Suggested action: {recommendation.action}</p></div>)}</div>}{analysis.balanceMismatch!==0&&<p className="mt-4 text-sm text-amber-800 bg-amber-50 rounded-lg p-3">Balance mismatch: assets differ from liabilities plus equity by {money(Math.abs(analysis.balanceMismatch))}. Complete or correct the balance-sheet figures before relying on solvency ratios.</p>}<p className="mt-4 text-xs leading-5 text-slate-400">Interpretation is based only on supplied figures and illustrative benchmarks. It is an analytical summary, not investment advice or a formal credit assessment.</p></div>
   </div>
  </div>
 </main>
}
