export type FinancialInput = {
  year: number;
  grossSales: number; returns: number; discounts: number; cogs: number;
  operatingExpenses: number; da: number; interestExpense: number; taxExpense: number;
  otherOperatingIncome: number; nonOperatingIncome: number;
  cash: number; receivables: number; inventory: number; otherCurrentAssets: number;
  ppe: number; otherNonCurrentAssets: number;
  payables: number; shortDebt: number; otherCurrentLiabilities: number; longDebt: number; otherNonCurrentLiabilities: number;
  shareCapital: number; retainedEarnings: number; otherEquity: number;
  operatingCashFlow: number; investingCashFlow: number; financingCashFlow: number; capex: number; beginningCash: number; debtServicePayments?: number;
  reportedOperatingProfit?: number; reportedNetProfit?: number;
  openingAssets?: number; openingEquity?: number; openingReceivables?: number; openingInventory?: number; openingPayables?: number;
  sharesOutstanding?: number; marketPricePerShare?: number; dividendsPerShare?: number;
  reportedCurrentAssets?: number; reportedCurrentLiabilities?: number; reportedTotalAssets?: number; reportedTotalLiabilities?: number; reportedTotalEquity?: number; reportedInterestBearingDebt?: number;
  priorRevenue?: number; priorGrossProfit?: number; priorOperatingProfit?: number; priorNetProfit?: number; priorAssets?: number; priorLiabilities?: number; priorOperatingCashFlow?: number;
};

export type Analysis = {
  netRevenue:number; grossProfit:number; operatingProfit:number; netProfit:number; ebit:number; ebitda:number;
  totalAssets:number; totalLiabilities:number; totalEquity:number; currentAssets:number; currentLiabilities:number;
  workingCapital:number; endingCash:number; netChangeCash:number; freeCashFlow:number;
  margins:{gross:number|null; operating:number|null; net:number|null; ebitda:number|null};
  ratios:{current:number|null; quick:number|null; cash:number|null; debtServiceCoverage:number|null; debtToEquity:number|null; liabilitiesToAssets:number|null; interestCoverage:number|null; equityRatio:number|null; assetTurnover:number|null; inventoryTurnover:number|null; receivablesTurnover:number|null; dso:number|null; dio:number|null; dpo:number|null; ccc:number|null; operatingCashFlowMargin:number|null; freeCashFlowMargin:number|null; operatingCashFlowRatio:number|null; returnOnAssets:number|null; returnOnEquity:number|null; earningsPerShare:number|null; priceToEarnings:number|null; priceToBook:number|null; dividendYield:number|null; cashFlowToDebt:number|null; bookValuePerShare:number|null; debtRatio:number|null};
  balanceMismatch:number; score:number|null; coverage:number; insights:string[]; recommendations:{title:string; evidence:string; action:string; priority:'High'|'Medium'|'Low'}[];
  growth:{revenue:number|null;grossProfit:number|null;operatingProfit:number|null;netProfit:number|null;assets:number|null;liabilities:number|null;operatingCashFlow:number|null};
};

const safeDivide=(n:number,d:number):number|null=>d===0?null:n/d;
const pct=(n:number,d:number):number|null=>{const r=safeDivide(n,d);return r===null?null:r*100};
const avg=(closing:number,opening?:number)=>opening===undefined?null:(closing+opening)/2;
const priorAvailable=(value:number|undefined):value is number=>value!==undefined&&value!==null&&value>0;

export function calculateFinancials(input:FinancialInput):Analysis{
  const netRevenue=input.grossSales-input.returns-input.discounts;
  const grossProfit=netRevenue-input.cogs;
  const operatingProfit=input.reportedOperatingProfit!==undefined?input.reportedOperatingProfit:grossProfit+input.otherOperatingIncome-input.operatingExpenses-input.da;
  const ebit=operatingProfit;
  const netProfit=input.reportedNetProfit!==undefined?input.reportedNetProfit:operatingProfit+input.nonOperatingIncome-input.interestExpense-input.taxExpense;
  const ebitda=ebit+input.da;
  const totalAssets=(input.reportedTotalAssets&&input.reportedTotalAssets>0)?input.reportedTotalAssets:input.cash+input.receivables+input.inventory+input.otherCurrentAssets+input.ppe+input.otherNonCurrentAssets;
  const currentAssets=(input.reportedCurrentAssets&&input.reportedCurrentAssets>=0)?input.reportedCurrentAssets:input.cash+input.receivables+input.inventory+input.otherCurrentAssets;
  const totalLiabilities=(input.reportedTotalLiabilities&&input.reportedTotalLiabilities>=0)?input.reportedTotalLiabilities:input.payables+input.shortDebt+input.otherCurrentLiabilities+input.longDebt+input.otherNonCurrentLiabilities;
  const currentLiabilities=(input.reportedCurrentLiabilities&&input.reportedCurrentLiabilities>=0)?input.reportedCurrentLiabilities:input.payables+input.shortDebt+input.otherCurrentLiabilities;
  const totalEquity=(input.reportedTotalEquity&&input.reportedTotalEquity!==0)?input.reportedTotalEquity:input.shareCapital+input.retainedEarnings+input.otherEquity;
  const workingCapital=currentAssets-currentLiabilities;
  const netChangeCash=input.operatingCashFlow+input.investingCashFlow+input.financingCashFlow;
  const endingCash=input.beginningCash+netChangeCash;
  const freeCashFlow=input.operatingCashFlow-input.capex;
  const avgAssets=avg(totalAssets,input.openingAssets); const avgEquity=avg(totalEquity,input.openingEquity);
  const interestBearingDebt=(input.reportedInterestBearingDebt&&input.reportedInterestBearingDebt>=0)?input.reportedInterestBearingDebt:input.shortDebt+input.longDebt;
  const quickAssets=input.cash+input.receivables+Math.max(0,input.otherCurrentAssets*0.5);
  const avgReceivables=avg(input.receivables,input.openingReceivables); const avgInventory=avg(input.inventory,input.openingInventory); const avgPayables=avg(input.payables,input.openingPayables);
  const receivablesTurnover=avgReceivables&&avgReceivables!==0&&netRevenue!==0?netRevenue/avgReceivables:null;
  const inventoryTurnover=avgInventory&&avgInventory!==0&&input.cogs!==0?input.cogs/avgInventory:null;
  const dso=receivablesTurnover?365/receivablesTurnover:null;
  const dio=inventoryTurnover?365/inventoryTurnover:null;
  const dpo=avgPayables&&avgPayables!==0&&input.cogs!==0?(365*avgPayables/input.cogs):null;

  const shares=input.sharesOutstanding&&input.sharesOutstanding>0?input.sharesOutstanding:null;
  const earningsPerShare=shares?safeDivide(netProfit,shares):null;
  const bookValuePerShare=shares?safeDivide(totalEquity,shares):null;
  const priceToEarnings=input.marketPricePerShare&&earningsPerShare&&earningsPerShare>0?safeDivide(input.marketPricePerShare,earningsPerShare):null;
  const priceToBook=input.marketPricePerShare&&bookValuePerShare&&bookValuePerShare>0?safeDivide(input.marketPricePerShare,bookValuePerShare):null;
  const dividendYield=input.marketPricePerShare&&input.dividendsPerShare!==undefined&&input.marketPricePerShare>0?safeDivide(input.dividendsPerShare,input.marketPricePerShare):null;

  const debtServicePayments=input.debtServicePayments&&input.debtServicePayments>0?input.debtServicePayments:null;
  const debtServiceCoverage=debtServicePayments===null?null:safeDivide(operatingProfit,debtServicePayments);

  const ratios={
    current:safeDivide(currentAssets,currentLiabilities),quick:safeDivide(quickAssets,currentLiabilities),cash:safeDivide(input.cash,currentLiabilities),debtServiceCoverage,
    debtToEquity:safeDivide(interestBearingDebt,totalEquity),liabilitiesToAssets:safeDivide(totalLiabilities,totalAssets),interestCoverage:input.interestExpense===0?null:ebit/input.interestExpense,equityRatio:safeDivide(totalEquity,totalAssets),
    assetTurnover:avgAssets&&avgAssets!==0?netRevenue/avgAssets:null,inventoryTurnover,receivablesTurnover,dso,dio,dpo,ccc:dso!==null&&dio!==null&&dpo!==null?dso+dio-dpo:null,
    operatingCashFlowMargin:pct(input.operatingCashFlow,netRevenue),freeCashFlowMargin:pct(freeCashFlow,netRevenue),operatingCashFlowRatio:safeDivide(input.operatingCashFlow,currentLiabilities),
    returnOnAssets:avgAssets!==null?pct(netProfit,avgAssets):pct(netProfit,totalAssets),returnOnEquity:avgEquity!==null?pct(netProfit,avgEquity):pct(netProfit,totalEquity),
    earningsPerShare,priceToEarnings,priceToBook,dividendYield:dividendYield===null?null:dividendYield*100,cashFlowToDebt:safeDivide(input.operatingCashFlow,interestBearingDebt),bookValuePerShare,debtRatio:safeDivide(interestBearingDebt,totalAssets)
  };
  const margins={gross:pct(grossProfit,netRevenue),operating:pct(operatingProfit,netRevenue),net:pct(netProfit,netRevenue),ebitda:pct(ebitda,netRevenue)};
  const balanceMismatch=totalAssets-(totalLiabilities+totalEquity);
  const insights:string[]=[]; const recommendations:Analysis['recommendations']=[];
  if(netRevenue>0&&margins.net!==null&&margins.net<5){insights.push('Revenue is positive, but net profit retention is low. Review pricing, operating costs, financing costs, and tax sensitivity.');recommendations.push({title:'Improve net profitability',evidence:`Net profit margin is ${margins.net.toFixed(1)}%.`,action:'Analyze product-level contribution margins and priority cost categories.',priority:'High'})}
  if(workingCapital<0){insights.push('Negative working capital may create difficulty meeting short-term obligations.');recommendations.push({title:'Strengthen working capital',evidence:`Working capital is ${workingCapital.toLocaleString()}.`,action:'Accelerate receivable collection and review near-term payment obligations.',priority:'High'})}
  if(netProfit>0&&input.operatingCashFlow<0){insights.push('The company is accounting-profitable but generated negative operating cash flow. Collection delays or working-capital investment may be the cause.');recommendations.push({title:'Investigate profit-to-cash gap',evidence:`Net profit is positive while operating cash flow is ${input.operatingCashFlow.toLocaleString()}.`,action:'Review receivables, inventory, and supplier payment timing.',priority:'High'})}
  if(ratios.debtToEquity!==null&&ratios.debtToEquity>2){insights.push('Interest-bearing debt is high relative to equity and may reduce financial flexibility.');recommendations.push({title:'Review financial leverage',evidence:`Debt-to-equity is ${ratios.debtToEquity.toFixed(2)}x.`,action:'Assess debt servicing capacity and refinancing options.',priority:'Medium'})}
  if(freeCashFlow>0)insights.push('Free cash flow is positive, indicating capacity to fund investment or reduce debt after capital expenditures.')
  if(!insights.length)insights.push('The available figures do not support a strong conclusion. Add more complete balance-sheet, cash-flow, and historical information.')

  const available=[netRevenue!==0,ratios.current!==null,ratios.debtToEquity!==null,input.operatingCashFlow!==0||freeCashFlow!==0,ratios.assetTurnover!==null].filter(Boolean).length;
  const coverage=Math.round(available/5*100);
  let score:number|null=null;
  if(Math.abs(balanceMismatch)<0.01&&coverage>0){
    let profitability=50, liquidity=50, solvency=50, cash=50, efficiency=50;
    if(margins.net!==null) profitability=Math.max(0,Math.min(100,50+margins.net*2));
    if(ratios.current!==null) liquidity=Math.max(0,Math.min(100,(ratios.current>=1.5?100:ratios.current/1.5*100)));
    if(ratios.debtToEquity!==null) solvency=Math.max(0,Math.min(100,ratios.debtToEquity<=1?100:100-(ratios.debtToEquity-1)*25));
    if(freeCashFlow>=0) cash=Math.max(50,Math.min(100,75+freeCashFlow/Math.max(netRevenue,1)*100)); else cash=Math.max(0,50+freeCashFlow/Math.max(netRevenue,1)*100);
    if(ratios.assetTurnover!==null) efficiency=Math.max(0,Math.min(100,ratios.assetTurnover*50));
    score=Math.round(profitability*.3+liquidity*.2+solvency*.2+cash*.2+efficiency*.1);
  }
  const growthRate=(current:number,prior?:number):number|null=>prior===undefined||prior===null||prior<=0?null:(current-prior)/prior*100;
  const growth={revenue:priorAvailable(input.priorRevenue)?growthRate(netRevenue,input.priorRevenue):null,grossProfit:priorAvailable(input.priorGrossProfit)?growthRate(grossProfit,input.priorGrossProfit):null,operatingProfit:priorAvailable(input.priorOperatingProfit)?growthRate(operatingProfit,input.priorOperatingProfit):null,netProfit:priorAvailable(input.priorNetProfit)?growthRate(netProfit,input.priorNetProfit):null,assets:priorAvailable(input.priorAssets)?growthRate(totalAssets,input.priorAssets):null,liabilities:priorAvailable(input.priorLiabilities)?growthRate(totalLiabilities,input.priorLiabilities):null,operatingCashFlow:priorAvailable(input.priorOperatingCashFlow)?growthRate(input.operatingCashFlow,input.priorOperatingCashFlow):null};
  return{netRevenue,grossProfit,operatingProfit,netProfit,ebit,ebitda,totalAssets,totalLiabilities,totalEquity,currentAssets,currentLiabilities,workingCapital,endingCash,netChangeCash,freeCashFlow,margins,ratios,growth,balanceMismatch,score,coverage,insights,recommendations};
}

export function scenario(input:FinancialInput,ass:{revenueGrowth:number;cogsChange:number;opexChange:number;interestChange:number;taxChange:number;capexChange:number}):Analysis{
  const next={
    ...input,
    grossSales:input.grossSales*(1+ass.revenueGrowth/100),
    cogs:input.cogs*(1+ass.cogsChange/100),
    operatingExpenses:input.operatingExpenses*(1+ass.opexChange/100),
    interestExpense:input.interestExpense*(1+ass.interestChange/100),
    taxExpense:input.taxExpense*(1+ass.taxChange/100),
    capex:input.capex*(1+ass.capexChange/100)
  };
  return calculateFinancials(next);
}

export type IndustryBenchmark = {
  netMargin: [number, number]; operatingMargin: [number, number]; currentRatio: [number, number]; debtToEquity: [number, number]; interestCoverage: [number, number]; assetTurnover: [number, number]; operatingCashFlowMargin: [number, number];
};

export const industryBenchmarks: Record<string, IndustryBenchmark> = {
  Manufacturing: {netMargin:[4,10],operatingMargin:[6,12],currentRatio:[1.3,2.2],debtToEquity:[0.5,1.5],interestCoverage:[3,8],assetTurnover:[0.8,1.5],operatingCashFlowMargin:[5,12]},
  Retail: {netMargin:[2,7],operatingMargin:[4,9],currentRatio:[1.1,2.0],debtToEquity:[0.6,1.8],interestCoverage:[3,7],assetTurnover:[1.5,3.0],operatingCashFlowMargin:[3,9]},
  Wholesale: {netMargin:[2,6],operatingMargin:[3,8],currentRatio:[1.2,2.0],debtToEquity:[0.6,1.8],interestCoverage:[3,7],assetTurnover:[1.5,2.8],operatingCashFlowMargin:[3,8]},
  Technology: {netMargin:[8,20],operatingMargin:[12,25],currentRatio:[1.5,3.0],debtToEquity:[0.2,1.0],interestCoverage:[5,15],assetTurnover:[0.5,1.2],operatingCashFlowMargin:[10,25]},
  'Professional services': {netMargin:[8,18],operatingMargin:[10,22],currentRatio:[1.2,2.5],debtToEquity:[0.2,1.0],interestCoverage:[5,15],assetTurnover:[0.8,1.8],operatingCashFlowMargin:[8,20]},
  Construction: {netMargin:[3,8],operatingMargin:[4,10],currentRatio:[1.2,2.0],debtToEquity:[0.8,2.0],interestCoverage:[2.5,6],assetTurnover:[1.0,2.0],operatingCashFlowMargin:[3,10]},
  'Transportation and logistics': {netMargin:[3,9],operatingMargin:[5,12],currentRatio:[1.0,1.8],debtToEquity:[0.8,2.0],interestCoverage:[2.5,7],assetTurnover:[0.7,1.5],operatingCashFlowMargin:[5,12]},
  Hospitality: {netMargin:[3,10],operatingMargin:[5,15],currentRatio:[0.8,1.5],debtToEquity:[0.8,2.5],interestCoverage:[2,6],assetTurnover:[0.5,1.2],operatingCashFlowMargin:[5,15]},
  Other: {netMargin:[5,12],operatingMargin:[7,15],currentRatio:[1.2,2.0],debtToEquity:[0.5,1.5],interestCoverage:[3,8],assetTurnover:[0.8,1.8],operatingCashFlowMargin:[5,12]}
};

export function getIndustryBenchmark(industry:string):IndustryBenchmark{return industryBenchmarks[industry]??industryBenchmarks.Other}

export function compareToBenchmark(value:number|null,range:[number,number],lowerIsBetter=false):{label:'Above reference range'|'Within reference range'|'Below reference range'|'Unavailable'; description:string}{
  if(value===null)return {label:'Unavailable',description:'Insufficient data'};
  const [low,high]=range;
  if(lowerIsBetter){if(value<=high&&value>=low)return{label:'Within reference range',description:`${value.toFixed(2)} is within the illustrative ${low.toFixed(2)}–${high.toFixed(2)} range.`};return value<low?{label:'Above reference range',description:`${value.toFixed(2)} is below the upper range boundary of ${high.toFixed(2)}; lower is generally favorable.`}:{label:'Below reference range',description:`${value.toFixed(2)} exceeds the upper range boundary of ${high.toFixed(2)}.`}}
  if(value>=low&&value<=high)return{label:'Within reference range',description:`${value.toFixed(2)} is within the illustrative ${low.toFixed(2)}–${high.toFixed(2)} range.`};
  return value>high?{label:'Above reference range',description:`${value.toFixed(2)} exceeds the upper reference boundary of ${high.toFixed(2)}.`}:{label:'Below reference range',description:`${value.toFixed(2)} is below the lower reference boundary of ${low.toFixed(2)}.`};
}
