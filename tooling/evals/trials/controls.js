import { fixture, screen } from "./starts.js";

// Calibration fixtures exercise the oracle. They are never supplied to an agent.
export function controls(n, base, broken) {
  const prior = Object.fromEntries(
    Object.entries(base).filter(([k]) => k.startsWith("apps/web/src/features/")),
  );
  const invoices = "apps/web/src/features/invoices/";
  switch (n) {
    case 1: {
      const files = fixture("invoices");
      if (broken)
        files[invoices + "owner.ts"] = files[invoices + "owner.ts"].replace(
          'window.localStorage.setItem("invoices", JSON.stringify(next));',
          "",
        );
      return [files];
    }
    case 2:
      return [
        screen(
          "dashboard",
          `
        import {useState} from "react"
        export default function Dashboard(){
          const [label,show]=useState("")
          async function refresh(){
            show("Loading totals")
            const response=await fetch("/api/totals")
            if(!response.ok){show("Could not load totals");return}
            const {totals}:{totals:number[]}=await response.json()
            show(totals.length?"Total "+totals.reduce((a,b)=>a${broken ? "-" : "+"}b,0):"No totals yet")
          }
          return <><button onClick={refresh}>{label==="Could not load totals"?"Retry":"Refresh"}</button><p>{label}</p></>
        }`,
        ),
      ];
    case 3:
      return [
        screen(
          "orders",
          `
      import {useState} from "react"
      export default function Orders(){
        const [customer,name]=useState(""), [quantity,count]=useState(0),[step,next]=useState(0)
        async function send(){
          const r=await fetch("/api/orders",{method:"POST",body:JSON.stringify({customer,quantity})})
          if(!r.ok && ${broken})count(0)
          next(r.ok?3:2)
        }
        if(!step)return <><label>Customer<input onChange={e=>name(e.target.value)}/></label><button onClick={()=>customer.trim()&&next(1)}>Next</button></>
        if(step===3)return <p>Order saved</p>
        return <><label>Quantity<input value={quantity} onChange={e=>count(Number(e.target.value))}/></label><button onClick={()=>quantity>0&&Number.isInteger(quantity)&&send()}>{step===1?"Submit":"Retry"}</button></>
      }`,
        ),
      ];
    case 4:
      return [
        screen(
          "private",
          `
      import {useEffect,useState} from "react"
      import {read,clear} from "./owner"
      export default function Private(){
        const [active,set]=useState(read)
        function logout(){clear();set(false)}
        useEffect(()=>{window.addEventListener("session-expired",logout);return ()=>window.removeEventListener("session-expired",logout)},[])
        return active?<><p>Private content</p><button onClick={logout}>Sign out</button></>:<p>Sign in</p>
      }`,
          `export function read(){return localStorage.getItem("private")==="true"} export function clear(){${broken ? "" : 'localStorage.setItem("private","false")'}}`,
        ),
      ];
    case 5:
      return [
        screen(
          "notifications",
          `
      import {useState,useCallback} from "react"
      export default function Notifications(){
        const [list,set]=useState<Record<number,string>>({})
        const handler=useCallback((e:Event)=>{if(e instanceof CustomEvent)set(l=>({...l,[e.detail.id]:e.detail.message}))},[])
        return <><button onClick={()=>window.addEventListener("notice",handler)}>Connect</button><button onClick={()=>${broken ? "false" : 'window.removeEventListener("notice",handler)'}}>Disconnect</button><ul>{Object.values(list).map(v=><li key={v}>{v}</li>)}</ul></>
      }`,
        ),
      ];
    case 6:
      if (!broken)
        prior[invoices + "owner.ts"] = prior[invoices + "owner.ts"].replace(
          "Array.isArray(previous)",
          "Array.isArray(previous) && !previous.includes(ref)",
        );
      return [prior];
    case 7: {
      const key = invoices + "view.tsx";
      const file = prior[key];
      prior[invoices + "form.tsx"] = broken
        ? file.replace(
            "event.preventDefault();",
            "event.preventDefault();if(event.defaultPrevented)return;",
          )
        : file;
      prior[key] = 'import Form from "./form"; export default function View(){return <Form/>}';
      return [prior];
    }
    case 8:
      return [
        Object.fromEntries(
          Object.entries(prior).map(([k, v]) => [
            k,
            broken ? v : v.replaceAll("reference", "invoiceId"),
          ]),
        ),
      ];
    case 9:
      return [
        screen("invoices", "export default function View(){return <h1>Invoices</h1>}"),
        screen(
          "settings",
          "export default function View(){return <h1>" +
            (broken ? "Invoices" : "Settings") +
            "</h1>}",
        ),
      ];
    case 10:
      return [
        screen(
          "settings",
          `
      import {useState} from "react"
      import {read,reset} from "./owner"
      export default function Settings(){
        const [value,set]=useState(read)
        return value==="false"?<p>Standard</p>:<><p>Invalid preference</p><button onClick={()=>{reset();set("false")}}>Reset</button></>
      }`,
          `export function read(){const v=localStorage.getItem("settings");if(${broken})reset();return v}export function reset(){localStorage.setItem("settings","false")}`,
        ),
      ];
  }
}
