"use client";
import {SettingsProvider,useSystemSettings} from "@/components/system-settings";
import {defaultSettings,pileTurningOverdue,type SystemSettings} from "@/lib/system-settings";
import {PasswordChange} from "@/components/password-change";
import {Access,useAccess} from "@/components/access";
import {can} from "@/lib/permissions";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import Image from "next/image"
import { nextPileNumber } from "@/lib/pile-create"
import { environmentalMetrics } from "@/lib/environmental-metrics"
import { temperatureRange, temperatureStatus } from "@/lib/temperature-rule"
import { migrateCollection } from "@/lib/collection-flow"
import { collectionAddressKeys, completeCollectionAddress, emptyCollectionAddress, formatCollectionAddress, formatCollectionCep, hasCollectionStreet, normalizeCep, type CollectionAddress } from "@/lib/collection-address"
import origemLogoUrl from "../public/favicon-orange-hd.png?inline"
import type { LucideIcon } from "lucide-react"
import {
  AlertTriangle, Bell, CalendarClock, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  Building2, CircleAlert, ClipboardCheck, Clock3, ExternalLink,
  Eye, EyeOff, FileSignature, Gauge, History, LayoutDashboard, ListFilter, LockKeyhole, LogOut, MapPin,
  MapPinned, MessageCircle, PackageOpen, Pencil, Plus, Recycle, RefreshCw, Repeat2,
  RotateCcw, Scale, Search, Settings2, ShieldCheck, Sprout, Thermometer, TrendingUp,
  Trash2, Truck, Users, Waves,
} from "lucide-react"
import { toast } from "sonner"

import { AuditEventDetails } from "@/components/audit-event-details"
import { ContractWorkspace } from "@/components/contracts/contract-workspace"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem,
  SidebarProvider, SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Toaster } from "@/components/ui/sonner"
import { collectionQueue } from "@/lib/collection-queue";
import { canDeleteContract } from "@/lib/permissions";
import { UserSettings } from "@/components/user-settings";
import { useContracts } from "@/hooks/use-contracts"
import { effectiveStatus, formatIsoDate, type Contract } from "@/lib/contracts"
import type { Pile } from "@/lib/pile-history"
import type { YardAction, YardSnapshot } from "@/lib/yard"

type View = "dashboard" | "alertas" | "leiras" | "coletas" | "pesagens" | "contratos" | "impacto" | "auditoria" | "configuracoes"
type Role = string
type AuthUser = { id: string; username: string; displayName: string; role: Role; mustChangePassword: boolean; permissions?: string[] }
type AuditCategory = "Geral" | "Coletas" | "Rotas" | "Leiras" | "Contratos" | "Configuração"
type Collection = {
  id: number; client: string; when: string; route: string; weight: number | null;
  contractId?: string; clientDocument?: string; status: "Agendada" | "Atrasada" | "Realizada"; note: string; outcome?: string; closedAt?: string; closedBy?: string;
  date: string; time: string; bombs: number; bombType: string; address: string;
  contactName: string; whatsapp: string; accessInstructions: string; addressFields?: CollectionAddress; containerCapacity?: string; contractedFrequency?: string; containerSupplier?: string;
  recurrence: "Não repetir" | "Semanal" | "2x por semana" | "Quinzenal" | "Mensal"
}
type Route = { id: number; name: string; area: string; day: string }
type RouteClosure = { id: string; routeName: string; collectionDate: string; note: string; closedBy: string; closedAt: string }
type AuditEntry = { id: number | string; action: string; detail: string; user: string; at: string; category: AuditCategory }
type DeleteTarget = { kind: "coleta" | "rota" | "leira"; id: number; label: string }

const NAV: { id: View; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Visão geral", icon: LayoutDashboard },
  { id: "alertas", label: "Central de alertas", icon: Bell },
  { id: "leiras", label: "Leiras", icon: Thermometer },
  { id: "coletas", label: "Coletas", icon: Truck },
  { id: "pesagens", label: "Pesagens", icon: Scale },
  { id: "contratos", label: "Contratos e clientes", icon: FileSignature },
  { id: "auditoria", label: "Auditoria", icon: History },
  { id: "configuracoes", label: "Configurações", icon: Settings2 },
]

const collectionTone = (s: Collection["status"]) => s === "Realizada"
  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
  : s === "Atrasada" ? "bg-red-100 text-red-800 border-red-200"
  : "bg-stone-100 text-stone-700 border-stone-200"

function normalizeCollection(item: Partial<Collection>, index: number): Collection {
  const time = item.time ?? item.when?.match(/\d{2}:\d{2}/)?.[0] ?? "09:00"
  const today = businessDateKey()
  const date = item.date ?? (item.when?.includes("Amanhã") ? addDays(today, 1) : today)
  return {
    id: item.id ?? Date.now() + index, client: item.client ?? "Cliente", when: item.when ?? `${date}, ${time}`,
    route: item.route ?? "Rota Norte", weight: item.weight ?? null, status: item.status ?? "Agendada", note: item.note ?? "", contractId: item.contractId, clientDocument: item.clientDocument, outcome: item.outcome, closedAt: item.closedAt, closedBy: item.closedBy,
    date, time, bombs: item.bombs ?? 2, bombType: item.bombType ?? "bombonas", address: item.address ?? "Endereço não informado",
    contactName: item.contactName ?? "", whatsapp: item.whatsapp ?? "", addressFields: item.addressFields, containerCapacity: item.containerCapacity, contractedFrequency: item.contractedFrequency, containerSupplier: item.containerSupplier,
    accessInstructions: item.accessInstructions ?? "", recurrence: item.recurrence ?? "Semanal",
  }
}

function formatDate(date: string) {
  const [year, month, day] = date.split("-")
  return `${day}/${month}/${year}`
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00`)
  value.setDate(value.getDate() + days)
  return value.toISOString().slice(0, 10)
}

function recurrenceDates(date: string, recurrence: Collection["recurrence"]) {
  if (recurrence === "Não repetir") return [date]
  const offsets = recurrence === "2x por semana" ? [0, 3, 7, 10, 14, 17]
    : recurrence === "Semanal" ? [0, 7, 14, 21]
    : recurrence === "Quinzenal" ? [0, 14, 28, 42]
    : [0, 30, 60, 90]
  return offsets.map((offset) => addDays(date, offset))
}

function longDate(date: string) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T12:00:00`))
}

function alertKey(scope: string, id: string | number, state: string) {
  return `${scope}:${id}:${state}`
}

const BUSINESS_TIME_ZONE = "America/Cuiaba"

function businessDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ""
  return `${value("year")}-${value("month")}-${value("day")}`
}

function businessDateTime(date = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: BUSINESS_TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).format(date)
}

function headerDate(date = new Date()) {
  const label = new Intl.DateTimeFormat("pt-BR", {
    timeZone: BUSINESS_TIME_ZONE, weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function weekdayName(date: Date) {
  const label = new Intl.DateTimeFormat("pt-BR", { timeZone: BUSINESS_TIME_ZONE, weekday: "long" }).format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function greeting(date: Date) {
  const hour = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", hour12: false }).format(date))
  if (hour < 12) return "Bom dia."
  if (hour < 18) return "Boa tarde."
  return "Boa noite."
}

function normalizeAuditEntry(entry: AuditEntry): AuditEntry {
  const migratedTime = entry.at.toLowerCase() === "agora" && typeof entry.id === "number" && entry.id > 1_000_000_000_000
    ? new Date(entry.id).toISOString()
    : entry.at
  return { ...entry, at: migratedTime, category: entry.category ?? "Geral" }
}

function auditEntryDate(entry: AuditEntry) {
  const isoDate = new Date(entry.at)
  if (!Number.isNaN(isoDate.getTime())) return isoDate
  const match = entry.at.match(/(\d{2})\/(\d{2})\/(\d{4}),?\s+(\d{2}):(\d{2})/)
  if (!match) return null
  return new Date(`${match[3]}-${match[2]}-${match[1]}T${match[4]}:${match[5]}:00-04:00`)
}

function auditDateParts(entry: AuditEntry) {
  const date = auditEntryDate(entry)
  if (!date) return { date: entry.at, time: "" }
  return {
    date: new Intl.DateTimeFormat("pt-BR", { timeZone: BUSINESS_TIME_ZONE }).format(date),
    time: new Intl.DateTimeFormat("pt-BR", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(date),
  }
}

export default function Home() {
  const [settingsReady,setSettingsReady]=useState(false);
  const [settings,setSettings]=useState<SystemSettings>(defaultSettings);
  const [myAccount,setMyAccount]=useState(false);
  const refreshSettings=async()=>{const r=await fetch("/api/settings",{cache:"no-store"});if(!r.ok)throw Error("Falha ao carregar parâmetros do sistema.");const d=await r.json();setSettings({...defaultSettings,...d.settings});setSettingsReady(true)};
  const [requestedView, setView] = useState<View>("dashboard")
  const [driverOpen, setDriverOpen] = useState(false)
  const [role, setRole] = useState<Role>("Administrativo")
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  useEffect(()=>{
    if(!authUser)return;
    const sync=async()=>{try{const r=await fetch("/api/auth/session",{cache:"no-store"});if(r.status===401){setAuthUser(null);return}if(r.ok){const {user}=await r.json();if(user&&JSON.stringify(user)!==JSON.stringify(authUser))setAuthUser(user)}}catch{}};
    window.addEventListener("focus",sync);const timer=window.setInterval(sync,15000);return()=>{window.removeEventListener("focus",sync);clearInterval(timer)}
  },[authUser]);
  useEffect(()=>{
   if(!authUser||authUser.mustChangePassword)return;
   const refresh=()=>refreshSettings().catch(e=>{toast.error(e.message);setSettingsReady(true)});
   void refresh();const timer=window.setInterval(refresh,30000);return()=>window.clearInterval(timer);
  },[authUser?.id,authUser?.mustChangePassword]);
  const [authChecked, setAuthChecked] = useState(false)
  const allowed=(k:string)=>!authUser?.mustChangePassword&&can(authUser,k)
  const view=allowed(requestedView+".ver")?requestedView:NAV.find(n=>allowed(n.id+".ver"))?.id
  const contractStore = useContracts(authChecked && allowed("contratos.ver"))
  const contracts = allowed("contratos.ver")?contractStore.contracts:[]
  const [threshold, setThreshold] = useState(40)
  const [margin, setMargin] = useState(2)
  const [piles, setPiles] = useState<Pile[]>([])
  const [yardReady, setYardReady] = useState(false)
  const [yardError, setYardError] = useState("")
  const yardRequest = useRef(0)
  const yardWriting = useRef(false)
  const yardOwner = useRef<string | null>(null)
  const yardCanRead = can(authUser,"leiras.ver") && !authUser?.mustChangePassword
  const yardCanHistory = can(authUser,"leiras.historico")
  const refreshYard = async () => {
    const owner = yardOwner.current
    const sequence = ++yardRequest.current
    const r = await fetch("/api/yard", { cache: "no-store" })
    if (!r.ok) throw new Error("Não foi possível carregar o pátio do banco.")
    const data = await r.json() as YardSnapshot
    if (sequence !== yardRequest.current || owner !== yardOwner.current) return
    setPiles(data.piles); setThreshold(data.threshold); setMargin(data.margin)
    setYardError(""); setYardReady(true)
  }
  useEffect(() => {
    yardOwner.current = authUser?.id ?? null; ++yardRequest.current
    setPiles([]); setThreshold(40); setMargin(2); setYardError("")
    if (!authUser || !yardCanRead) { setYardReady(true); return }
    setYardReady(false)
    let cancelled=false
    const refresh=()=>{if(yardWriting.current)return;void refreshYard().catch(error=>{if(!cancelled)setYardError(error.message)})}
    refresh(); const timer=window.setInterval(refresh,30000); window.addEventListener("focus",refresh)
    return()=>{cancelled=true;++yardRequest.current;window.clearInterval(timer);window.removeEventListener("focus",refresh)}
  },[authUser?.id,yardCanRead,yardCanHistory])
  const writeYard=async(payload:YardAction)=>{
    if(yardWriting.current)throw new Error("Aguarde a operação anterior.")
    yardWriting.current=true; ++yardRequest.current
    try {
      const response=await fetch("/api/yard",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
      if(!response.ok)throw new Error((await response.json().catch(()=>({}))).error??"Não foi possível salvar o pátio.")
      try{await refreshYard()}catch{setYardError("Registro salvo. Recarregue a página para sincronizar o pátio.")}
    }finally{yardWriting.current=false}
  }
  const [collections, setCollections] = useState<Collection[]>([])
  const [routes, setRoutes] = useState<Route[]>([])
  const [configOpen, setConfigOpen] = useState(false)
  const [measureOpen, setMeasureOpen] = useState(false)
  const [pileCreateOpen, setPileCreateOpen] = useState(false)
  const [collectionOpen, setCollectionOpen] = useState(false)
  const [collectionEditing, setCollectionEditing] = useState<Collection | "new" | null>(null)
  const [weighingCollection, setWeighingCollection] = useState<Collection | null>(null)
  const [routeOpen, setRouteOpen] = useState(false)
  const [routeEditing, setRouteEditing] = useState<Route | "new" | null>(null)
  const [closures, setClosures] = useState<RouteClosure[]>([])
  const [closingStop, setClosingStop] = useState<Collection | null>(null)
  const [closingRoute, setClosingRoute] = useState<{ date: string; route: string } | null>(null)
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [selectedPile, setSelectedPile] = useState(1)
  const [historyPile, setHistoryPile] = useState<number | null>(null)
  const [acknowledgedAlerts, setAcknowledgedAlerts] = useState<string[]>([])
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [currentTime, setCurrentTime] = useState(() => new Date())
  const [hydrated, setHydrated] = useState(false)
  const [operationsReady, setOperationsReady] = useState(false)

  useEffect(() => {
    void fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) return null
        return response.json() as Promise<{ user: AuthUser }>
      })
      .then((result) => {
        if (result?.user) {
          setAuthUser(result.user)
          setRole(result.user.role)
          if (result.user.role === "Motorista") setView("coletas")
        }
      })
      .finally(() => setAuthChecked(true))
  }, [])

  // Reconhecimento de alertas e registros locais antigos não são um banco compartilhado.
  // Não sobrescrevemos nem importamos automaticamente o pátio antigo.
  useEffect(() => {
    try {
      const data=JSON.parse(window.localStorage.getItem("origem-preferencias-v1")??"{}")
      setAudit(Array.isArray(data.audit)?data.audit.map(normalizeAuditEntry):[])
      setAcknowledgedAlerts(Array.isArray(data.acknowledgedAlerts)?data.acknowledgedAlerts:[])
    } catch { toast.error("Não foi possível ler as preferências locais.") }
    setHydrated(true)
  }, [])
  useEffect(() => {
    if (!hydrated) return
    try { window.localStorage.setItem("origem-preferencias-v1", JSON.stringify({ audit, acknowledgedAlerts })) }catch { /* dados do pátio permanecem no servidor */ }
  }, [hydrated, audit, acknowledgedAlerts])
  useEffect(() => {
    if (!authChecked || !authUser || authUser.mustChangePassword || !hydrated) return
    if(!can(authUser,"coletas.ver")&&!can(authUser,"pesagens.ver")){setCollections([]);setRoutes([]);setClosures([]);setOperationsReady(true);return}
    let cancelled = false
    const loadOperations = async () => {
      try {
        const response = await fetch("/api/operations")
        if (!response.ok) throw new Error("Falha ao carregar rotas e coletas.")
        const data = await response.json() as { collections: Collection[]; routes: Route[]; closures: RouteClosure[] }
        if (!cancelled) { setCollections(data.collections.map(normalizeCollection)); setRoutes(data.routes); setClosures(data.closures); setOperationsReady(true) }
      } catch (error) { if (!cancelled) toast.error(error instanceof Error ? error.message : "Falha ao carregar a operação.") }
    }
    void loadOperations()
    return () => { cancelled = true }
  }, [authChecked, authUser, hydrated])
  useEffect(() => {
    if (!operationsReady || !authUser || authUser.mustChangePassword || (!can(authUser,"coletas.ver")&&!can(authUser,"pesagens.ver"))) return
    const refresh = async () => {
      try {
        const response = await fetch("/api/operations", { cache: "no-store" })
        if (!response.ok) return
        const data = await response.json() as { collections: Collection[]; routes: Route[]; closures: RouteClosure[] }
        setCollections(data.collections.map(normalizeCollection))
        setRoutes(data.routes)
        setClosures(data.closures)
      } catch { /* manter dados exibidos até a conexão voltar */ }
    }
    const timer = window.setInterval(() => void refresh(), 30_000)
    return () => window.clearInterval(timer)
  }, [operationsReady, authUser])
  const writeOperations = async (payload: { collections?: Collection[]; routes?: Route[] }) => {
    const response = await fetch("/api/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
    if (!response.ok) throw new Error((await response.json() as { error?: string }).error ?? "Falha ao salvar no banco.")
  }
  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  if (!hydrated || !authChecked || (authUser !== null && !authUser.mustChangePassword && (!operationsReady||!settingsReady||(!yardReady&&!yardError)))) {
    return <main className="app-boot" aria-busy="true" aria-label="Carregando Origem Gestão"><div className="app-boot-brand"><Image src={origemLogoUrl} alt="" width={60} height={60} unoptimized /><div><strong>Origem Gestão</strong><span>Sincronizando a operação</span></div></div><div className="app-boot-progress"><span /></div></main>
  }

  if (!authUser) {
    return <><LoginScreen onAuthenticated={(user) => { setAuthUser(user); setRole(user.role); setView(user.role === "Motorista" ? "coletas" : "dashboard") }} /><Toaster richColors position="top-right" /></>
  }

  if(authUser.mustChangePassword)return <PasswordChange/>

  if(myAccount)return <PasswordChange voluntary close={()=>setMyAccount(false)}/>

  const isMaster = allowed("coletas.rotas")

  const classify = (temp: number) => temperatureStatus(temp, threshold, margin)
  const todayKey = businessDateKey(currentTime)
  const visiblePiles=allowed("leiras.ver")?piles:[]
  const critical = visiblePiles.filter((p) => !p.unmeasured && (classify(p.temperature) === "Fora da faixa"||pileTurningOverdue(p,settings.alerts.pileTurningDays,currentTime)))
  const monitoredContracts = contracts.map((contract) => ({ ...contract, status: effectiveStatus(contract.storedStatus, contract.endDate, currentTime,settings.alerts.contractDays) }))
  const expiring = monitoredContracts.filter((c) => c.status === "expiring" || c.status === "expired")
  const liveCollections = (allowed("coletas.ver")||allowed("pesagens.ver")?collections:[]).map((item) => migrateCollection(item, currentTime,settings.alerts.collectionToleranceMinutes))
  const pending = liveCollections.filter((c) => c.status === "Atrasada")
  const alertPiles = critical
  const alertKeys = {
    contratos: expiring.map((contract) => alertKey("contrato", contract.id, `${contract.status}-${contract.endDate}`)),
    leiras: alertPiles.map((pile) => alertKey("leira", pile.id, `${pile.temperature}-${threshold}-${margin}-${pile.turnedAt}-${settings.alerts.pileTurningDays}`)),
    coletas: pending.map((collection) => alertKey("coleta", collection.id, `${collection.status}-${collection.note}`)),
  }
  const acknowledged = new Set(acknowledgedAlerts)
  const contractAttentionCount = expiring.reduce((count, contract, index) => count + (contract.status === "expired" || !acknowledged.has(alertKeys.contratos[index]) ? 1 : 0), 0)
  const pileAttentionCount = alertKeys.leiras.filter((key) => !acknowledged.has(key)).length
  const collectionAttentionCount = alertKeys.coletas.filter((key) => !acknowledged.has(key)).length
  const badge: Partial<Record<View, number>> = {
    contratos: contractAttentionCount, leiras: pileAttentionCount,
    coletas: collectionAttentionCount, alertas: contractAttentionCount + pileAttentionCount + collectionAttentionCount,
  }

  const registerAudit = (action: string, detail: string, category: AuditCategory = "Geral") => setAudit((items) => [{ id: Date.now(), action, detail, user: `${authUser.displayName} (${role})`, at: new Date().toISOString(), category }, ...items])
  const markAlertsRead = (keys: string[]) => allowed("alertas.reconhecer") && setAcknowledgedAlerts((current) => Array.from(new Set([...current, ...keys])))
  const navigate = (nextView: View) => {
    if(!allowed(nextView+".ver"))return
    const expiringReminderKeys = expiring.flatMap((contract, index) => contract.status === "expiring" ? [alertKeys.contratos[index]] : [])
    if (nextView === "alertas") markAlertsRead([...expiringReminderKeys, ...alertKeys.leiras, ...alertKeys.coletas])
    if (nextView === "contratos") markAlertsRead(expiringReminderKeys)
    if (nextView === "leiras") markAlertsRead(alertKeys.leiras)
    if (nextView === "coletas") markAlertsRead(alertKeys.coletas)
    setView(nextView)
  }

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null)
    setAuthUser(null)
    setOperationsReady(false)
    setRole("Administrativo")
    setView("dashboard")
    toast.success("Sessão encerrada.")
  }

  const addPile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!allowed("leiras.criar")) return
    const data = new FormData(event.currentTarget)
    const id = Number(data.get("pileNumber")); const name = String(data.get("pileName") ?? "").trim()
    const temperature = String(data.get("initialTemperature") ?? "").trim(); const humidity = String(data.get("initialHumidity") ?? "").trim()
    if (Boolean(temperature) !== Boolean(humidity)) return toast.error("Preencha temperatura e umidade juntas, ou deixe ambas em branco.")
    const reading = temperature && humidity ? { temperature: Number(temperature), humidity: Number(humidity), observation: "Medição inicial no cadastro da leira" } : undefined
    try {
      await writeYard({action:"create",id,name,reading})
      setPileCreateOpen(false); toast.success(`Leira ${id} adicionada.`)
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha ao cadastrar leira.") }
  }
  const openMeasure = (id: number) => { if(!allowed("leiras.medir"))return;setSelectedPile(id); setMeasureOpen(true) }
  const saveConfig = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    if (!allowed("leiras.regra")) return
    const limit = Number(form.get("threshold")); const proximity = Number(form.get("margin"))
    const reason = String(form.get("reason")).trim()
    if (!Number.isFinite(limit) || !Number.isFinite(proximity) || limit < 20 || limit > 80 || proximity < 0 || proximity > 15) return toast.error("Revise os valores informados.")
    if (!reason) return toast.error("Informe a justificativa da alteração.")
    try { await writeYard({action:"rule",threshold:limit,margin:proximity,reason}); setConfigOpen(false); toast.success("Regra de temperatura atualizada.") }catch(error){toast.error(error instanceof Error?error.message:"Falha ao salvar a regra.")}
  }
  const addMeasurement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    if(!allowed("leiras.medir"))return;
    const temperature = Number(form.get("temperature")); const humidity = Number(form.get("humidity"))
    const observation = String(form.get("observation") ?? "").trim()
    if (!Number.isFinite(temperature) || temperature < 0 || temperature > 100 || !Number.isFinite(humidity) || humidity < 0 || humidity > 100) return toast.error("Confira os valores da medição.")
    try { await writeYard({action:"measure",id:selectedPile,reading:{temperature,humidity,observation}}); setMeasureOpen(false); toast.success(`Medição da leira ${selectedPile} registrada.`) }catch(error){toast.error(error instanceof Error?error.message:"Falha ao registrar medição.")}
  }
  const saveCollection = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    const client = String(form.get("collectionClient") ?? "").trim()
    const linkedContract = contracts.find((item) => item.id === form.get("collectionContractId"))
    const date = String(form.get("collectionDate")).trim()
    const time = String(form.get("collectionTime")).trim()
    const previous = collectionEditing && collectionEditing !== "new" ? collectionEditing : null
    const route = previous?.route ?? ""
    const status = (collectionEditing && collectionEditing !== "new" && collectionEditing.status === "Realizada" ? "Realizada" : "Agendada") as Collection["status"]
    const note = String(form.get("collectionNote")).trim()
    const bombs = Number(form.get("collectionBombs") ?? previous?.bombs ?? 0)
    const bombType = String(form.get("collectionBombType") ?? previous?.bombType ?? "").trim()
    const containerCapacity = String(form.get("collectionCapacity") ?? previous?.containerCapacity ?? "").trim()
    const contractedFrequency = String(form.get("collectionContractedFrequency") ?? previous?.contractedFrequency ?? "").trim()
    const containerSupplier = String(form.get("collectionSupplier") ?? previous?.containerSupplier ?? "").trim()
    if (!Number.isInteger(bombs) || bombs < 0 || bombs > 1000) return toast.error("Informe uma quantidade válida de recipientes.")
    const addressFields = Object.fromEntries(collectionAddressKeys.map(([key])=>[key,String(form.get("collectionAddress."+key) ?? "").trim()])) as CollectionAddress
    const legacyAddress = String(form.get("collectionAddress") ?? "").trim()
    if (addressFields.cep && normalizeCep(addressFields.cep).length !== 8) return toast.error("Informe um CEP com 8 dígitos.")
    if (!legacyAddress && hasCollectionStreet(addressFields) && !completeCollectionAddress(addressFields)) return toast.error("Complete logradouro, número, bairro, cidade e UF da coleta.")
    const address = completeCollectionAddress(addressFields) ? formatCollectionAddress(addressFields) : legacyAddress
    const contactName = String(form.get("collectionContact")).trim()
    const whatsapp = String(form.get("collectionWhatsapp")).replace(/\D/g, "")
    const accessInstructions = String(form.get("collectionAccess")).trim()
    const recurrence = collectionEditing && collectionEditing !== "new" ? collectionEditing.recurrence : "Não repetir"
    if (!client || !date || !time || !status || !address) return toast.error("Preencha os dados obrigatórios da coleta.")

    const weight = status === "Realizada" && collectionEditing && collectionEditing !== "new" ? collectionEditing.weight : null
    const updated: Collection = { ...(collectionEditing && collectionEditing !== "new" ? collectionEditing : {}), id: collectionEditing === "new" || !collectionEditing ? Date.now() : collectionEditing.id, client, contractId: linkedContract?.id ?? (String(form.get("collectionContractId")||"").replace(/^legacy$/,"") || previous?.contractId), clientDocument: linkedContract?.document ?? previous?.clientDocument, when: `${formatDate(date)}, ${time}`, date, time, route, bombs, bombType, containerCapacity, contractedFrequency, containerSupplier, address, addressFields, contactName, whatsapp, accessInstructions, recurrence, weight, status, note, outcome: collectionEditing && collectionEditing !== "new" ? collectionEditing.outcome : undefined }
    if (collectionEditing === "new") {
      const dates = recurrenceDates(date, recurrence)
      const generated = dates.map((generatedDate, index) => ({ ...updated, id: updated.id + index, date: generatedDate, when: `${formatDate(generatedDate)}, ${time}` }))
      try { await writeOperations({ collections: generated }) } catch (error) { return toast.error(error instanceof Error ? error.message : "Falha ao salvar coletas.") }
      setCollections((all) => [...all, ...generated]); registerAudit("Coleta programada", `${client} — ${recurrence}`, "Coletas"); toast.success(dates.length > 1 ? `${dates.length} coletas programadas pela recorrência.` : "Nova coleta adicionada.")
    } else {
      try { await writeOperations({ collections: [updated] }) } catch (error) { return toast.error(error instanceof Error ? error.message : "Falha ao salvar coleta.") }
      setCollections((all) => all.map((collection) => collection.id === updated.id ? updated : collection)); registerAudit("Coleta atualizada", `${client} — ${status}`, "Coletas"); toast.success("Coleta atualizada.")
    }
    setCollectionOpen(false); setCollectionEditing(null)
  }
  const saveWeighing = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!weighingCollection || !collections.some((item) => item.id === weighingCollection.id && item.status === "Realizada")) return toast.error("Coleta não encontrada ou ainda não realizada.")
    const weight = Number(new FormData(event.currentTarget).get("weight"))
    if (!Number.isFinite(weight) || weight <= 0) return toast.error("Informe um peso maior que zero.")
    try { await writeOperations({ collections: [{ ...weighingCollection, weight }] }) }
    catch (error) { return toast.error(error instanceof Error ? error.message : "Falha ao salvar peso.") }
    setCollections((items) => items.map((item) => item.id === weighingCollection.id ? { ...item, weight } : item))
    registerAudit("Pesagem registrada", `${weighingCollection.client} — ${formatDate(weighingCollection.date)} — ${weight} kg`, "Coletas")
    setWeighingCollection(null)
    toast.success("Peso da coleta registrado.")
  }
  const changeCollectionStatus = async (item: Collection, outcome: string, note: string, weight: number | null,reason?:string) => {
    try {
      const response = await fetch("/api/operations", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, outcome, weight, note: note.trim(),reason }) })
      const result = await response.json() as { collection?: Collection; error?: string }
      if (!response.ok || !result.collection) throw new Error(result.error ?? "Falha ao atualizar coleta.")
      setCollections((items) => items.map((current) => current.id === item.id ? result.collection! : current))
      setClosures((items) => items.filter((closure) => closure.id !== `${item.date}:${item.route}`))
      setClosingStop(null)
      registerAudit("Coleta encerrada", `${item.client} — ${outcome === "com_coleta" ? `${weight} kg` : note}`, "Coletas")
      toast.success("Coleta encerrada e registrada no histórico de Coletas.")
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha ao atualizar coleta.") }
  }
  const finishRoute = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!closingRoute) return
    const note = String(new FormData(event.currentTarget).get("closureNote") ?? "").trim()
    if (note.length < 3) return toast.error("Informe uma observação para fechar a rota.")
    try {
      const response = await fetch("/api/operations/closures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: closingRoute.date, route: closingRoute.route, note }) })
      const data = await response.json() as { closure?: RouteClosure; error?: string }
      if (!response.ok || !data.closure) throw new Error(data.error ?? "Falha ao fechar rota.")
      setClosures((items) => [...items.filter((item) => item.id !== data.closure!.id), data.closure!])
      setClosingRoute(null)
      toast.success("Rota fechada com observação.")
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha ao fechar rota.") }
  }
  const turn = async (id: number) => {
    if(!allowed("leiras.revolver"))return
    try { await writeYard({action:"turn",id});toast.success(`Revolvimento da leira ${id} registrado.`) }catch(error){toast.error(error instanceof Error?error.message:"Falha ao registrar revolvimento.")}
  }
  const saveRoute = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    const name = String(form.get("routeName")).trim()
    const area = String(form.get("routeArea")).trim()
    const day = String(form.get("routeDay")).trim()
    if (!name || !area || !day) return toast.error("Preencha todos os dados da rota.")
    if (routeEditing === "new") {
      const route = { id: Date.now(), name, area, day }
      try { await writeOperations({ routes: [route] }) } catch (error) { return toast.error(error instanceof Error ? error.message : "Falha ao salvar rota.") }
      setRoutes((all) => [...all, route])
      registerAudit("Rota criada", name, "Rotas")
      toast.success("Nova rota adicionada.")
    } else if (routeEditing) {
      const oldName = routeEditing.name
      try { await writeOperations({ routes: [{ id: routeEditing.id, name, area, day }], collections: collections.filter((item) => item.route === oldName).map((item) => ({ ...item, route: name })) }) } catch (error) { return toast.error(error instanceof Error ? error.message : "Falha ao atualizar rota.") }
      setRoutes((all) => all.map((route) => route.id === routeEditing.id ? { ...route, name, area, day } : route))
      setCollections((all) => all.map((collection) => collection.route === oldName ? { ...collection, route: name } : collection))
      registerAudit("Rota atualizada", `${oldName} → ${name}`, "Rotas")
      toast.success("Rota atualizada nas coletas vinculadas.")
    }
    setRouteEditing(null)
  }
  const confirmDeletion = async () => {
    if (!deleteTarget || !allowed(({leira:"leiras.excluir",coleta:"coletas.excluir",rota:"coletas.excluir_rota"})[deleteTarget.kind])) return
    if (deleteTarget.kind === "coleta") {
      const response = await fetch("/api/operations", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "collection", id: deleteTarget.id }) })
      if (!response.ok) return toast.error("Falha ao excluir coleta.")
      setCollections((all) => all.filter((collection) => collection.id !== deleteTarget.id))
      registerAudit("Coleta excluída", deleteTarget.label, "Coletas")
    }
    if (deleteTarget.kind === "rota") {
      const response = await fetch("/api/operations", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "route", id: deleteTarget.id }) })
      if (!response.ok) return toast.error("Falha ao excluir rota.")
      try { await writeOperations({ collections: collections.filter((item) => item.route === deleteTarget.label).map((item) => ({ ...item, route: "Sem rota definida" })) }) } catch (error) { return toast.error(error instanceof Error ? error.message : "Falha ao atualizar coletas.") }
      setRoutes((all) => all.filter((route) => route.id !== deleteTarget.id))
      setCollections((all) => all.map((collection) => collection.route === deleteTarget.label ? { ...collection, route: "Sem rota definida" } : collection))
      registerAudit("Rota excluída", `${deleteTarget.label} — coletas vinculadas ficaram sem rota`, "Rotas")
    }
    if (deleteTarget.kind === "leira") {
      try { await writeYard({action:"delete",id:deleteTarget.id,confirmed:true}) }catch(error){return toast.error(error instanceof Error?error.message:"Falha ao excluir leira.")}
    }
    toast.success(`${deleteTarget.kind === "leira" ? "Leira" : deleteTarget.kind === "rota" ? "Rota" : "Coleta"} excluída.`)
    setDeleteTarget(null)
  }

  return (
    <SettingsProvider value={{settings,refresh:refreshSettings}}><Access.Provider value={allowed}><SidebarProvider>
      <Sidebar collapsible="icon" className="border-r-0">
        <SidebarHeader className="p-4 group-data-[collapsible=icon]:p-2">
          <button type="button" className="brand-box text-left" aria-label="Ir para Visão geral" disabled={!allowed("dashboard.ver")} onClick={() => navigate("dashboard")}>
            <Image src={origemLogoUrl} alt="Logo da Origem Compostagem" width={60} height={60} className="brand-logo" unoptimized />
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="font-display text-xl font-bold leading-none text-[#2F241D]">Origem Gestão</p>
              
            </div>
          </button>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="text-[#8A7568]">Operação</SidebarGroupLabel>
            <SidebarGroupContent><SidebarMenu>
              {NAV.filter(item=>allowed(item.id+".ver")).map(({ id, label, icon: Icon }) => <SidebarMenuItem key={id}>
                <SidebarMenuButton tooltip={label} isActive={view === id} onClick={() => navigate(id)} className="nav-button">
                  <Icon /><span>{label}</span>
                </SidebarMenuButton>
                {badge[id] ? <SidebarMenuBadge className="nav-badge">{badge[id]}</SidebarMenuBadge> : null}
              </SidebarMenuItem>)}
            </SidebarMenu></SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

      </Sidebar>

      <SidebarInset className="min-w-0 bg-[#FFFAF2]">
        <header className="app-header">
          <div className="app-header-title flex min-w-0 items-center gap-3"><SidebarTrigger className="md:hidden" /><div className="min-w-0">
            <p className="font-display text-lg font-bold text-[#2F241D]">{NAV.find((item) => item.id === view)?.label}</p>
            <p className="hidden text-xs text-[#806F64] sm:block">{headerDate(currentTime)}</p>
          </div></div>
          <div className="app-header-actions flex items-center gap-3">
            <span className="account-chip"><strong>{authUser.displayName}</strong></span>
            <Button size="sm" variant="outline" aria-label="Sair do sistema" onClick={() => void logout()}><LogOut />Sair</Button>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1440px] p-4 md:p-8">
          {yardError && yardCanRead && <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800"><span>{yardError}</span><Button variant="outline" size="sm" onClick={()=>void refreshYard().catch(error=>setYardError(error.message))}>Tentar novamente</Button></div>}
          {view === "dashboard" && <Dashboard contracts={monitoredContracts} piles={visiblePiles} collections={liveCollections} today={todayKey} currentTime={currentTime} threshold={threshold} margin={margin} classify={classify} expiring={expiring} pending={pending} critical={critical} go={navigate} measure={openMeasure} />}
          {view === "contratos" && <ContractWorkspace collections={liveCollections} store={contractStore} actor={authUser.displayName} canArchive={allowed("contratos.arquivar")} canDeletePermanently={canDeleteContract(authUser)} onAudit={(action, detail) => registerAudit(action, detail, "Contratos")} />}
          {view === "leiras" && yardReady && <PilesView piles={piles} threshold={threshold} margin={margin} canManage={allowed("leiras.regra")} add={() => setPileCreateOpen(true)} classify={classify} config={() => setConfigOpen(true)} measure={openMeasure} history={setHistoryPile} turn={turn} remove={(pile) => setDeleteTarget({ kind: "leira", id: pile.id, label: String(pile.id) })} />}
          {view === "coletas" && <CollectionsView collections={liveCollections} canManage={allowed("coletas.excluir")} driver={!allowed("coletas.historico")} addCollection={() => { setCollectionEditing("new"); setCollectionOpen(true) }} editCollection={(collection) => { setCollectionEditing(collection); setCollectionOpen(true) }} removeCollection={(collection) => setDeleteTarget({ kind: "coleta", id: collection.id, label: collection.client })} /> }
          {view === "pesagens" && <WeighingsView collections={liveCollections} weigh={setClosingStop} />}
          {view === "alertas" && <AlertsView expiring={expiring} piles={alertPiles} pending={pending} acknowledged={acknowledged} keys={alertKeys} classify={classify} go={navigate} />}
          {!view && <p>Nenhum módulo autorizado. Solicite acesso ao Suporte.</p>}
          {view === "auditoria" && <AuditView entries={audit} />}
          {view === "configuracoes" && <UserSettings actorRole={authUser.role} config={()=>setConfigOpen(true)} onChange={async () => { const response = await fetch("/api/auth/session"); if (response.ok) { const result = await response.json(); setAuthUser(result.user); } }} />}
        </div>
      </SidebarInset>

      <ConfigDialog key={`${configOpen}-${threshold}-${margin}`} open={configOpen && allowed("leiras.regra")} close={setConfigOpen} threshold={threshold} margin={margin} save={saveConfig} />
      <DriverAccountDialog open={driverOpen} close={() => setDriverOpen(false)} />
      <AddPileDialog key={`${pileCreateOpen}-${piles.map((pile) => pile.id).join("-")}`} open={pileCreateOpen && allowed("leiras.criar")} close={() => setPileCreateOpen(false)} suggestedNumber={nextPileNumber(piles)} save={addPile} />
      <MeasureDialog open={measureOpen && allowed("leiras.medir")} close={setMeasureOpen} pile={selectedPile} save={addMeasurement} />
      <PileHistoryDialog pile={allowed("leiras.historico")?piles.find((pile) => pile.id === historyPile):undefined} close={() => setHistoryPile(null)} measure={(id) => { setHistoryPile(null); openMeasure(id) }} />
      {collectionOpen && allowed(collectionEditing==="new"?"coletas.criar":"coletas.editar") && <CollectionDialog open={collectionOpen} close={(value) => { setCollectionOpen(value); if (!value) setCollectionEditing(null) }} collection={collectionEditing} routes={routes} contracts={contracts} defaultDate={todayKey} save={saveCollection} />}
      <CollectionFinishDialog collection={allowed("pesagens.baixar")?closingStop:null} close={() => setClosingStop(null)} save={changeCollectionStatus} />
      <Dialog open={closingRoute !== null&&allowed("coletas.fechar_rota")} onOpenChange={(open) => !open && setClosingRoute(null)}><DialogContent><form onSubmit={finishRoute}><DialogHeader><DialogTitle>Fechar rota — {closingRoute?.route}</DialogTitle><DialogDescription>Confirme o fechamento da rota de {closingRoute && formatDate(closingRoute.date)}. Todas as paradas devem ter resultado e observação.</DialogDescription></DialogHeader><div className="my-5"><Field id="closureNote" label="Observação de fechamento"><Textarea id="closureNote" name="closureNote" required minLength={3} placeholder="Ex.: Rota concluída; uma parada sem entrega por cliente ausente." /></Field></div><DialogFooter><Button type="button" variant="outline" onClick={() => setClosingRoute(null)}>Cancelar</Button><Button type="submit">Fechar rota</Button></DialogFooter></form></DialogContent></Dialog>
      <Dialog open={weighingCollection !== null&&allowed("pesagens.corrigir")} onOpenChange={(open) => !open && setWeighingCollection(null)}><DialogContent><form onSubmit={saveWeighing}><DialogHeader><DialogTitle>Registrar pesagem</DialogTitle><DialogDescription>{weighingCollection?.client} • {weighingCollection && formatDate(weighingCollection.date)}. O peso ficará vinculado a esta coleta.</DialogDescription></DialogHeader><div className="my-5 space-y-2"><Label htmlFor="weighingWeight">Peso coletado (kg)</Label><Input id="weighingWeight" name="weight" type="number" min="0.001" step="any" defaultValue={weighingCollection?.weight ?? ""} required /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setWeighingCollection(null)}>Cancelar</Button><Button type="submit">Salvar pesagem</Button></DialogFooter></form></DialogContent></Dialog>
      <RouteDialog open={routeOpen&&allowed("coletas.rotas")} close={setRouteOpen} routes={routes} collections={liveCollections} canManage={allowed("coletas.excluir_rota")} editing={routeEditing} setEditing={setRouteEditing} save={saveRoute} remove={(route) => setDeleteTarget({ kind: "rota", id: route.id, label: route.name })} />
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Excluir {deleteTarget?.kind === "leira" ? "esta leira" : deleteTarget?.kind === "rota" ? "esta rota" : "esta coleta"}?</AlertDialogTitle><AlertDialogDescription>{deleteTarget?.kind === "rota" ? "As coletas vinculadas permanecerão registradas, mas ficarão sem rota definida." : "Esta ação remove o registro operacional e não poderá ser desfeita."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={confirmDeletion}><Trash2 />Excluir</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <Toaster richColors position="top-right" />
    </SidebarProvider></Access.Provider></SettingsProvider>
  )
}

function DriverAccountDialog({ open, close }: { open: boolean; close: () => void }) {
  const [saving, setSaving] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      const response = await fetch("/api/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName: form.get("displayName"), username: form.get("username"), password: form.get("password") }) })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? "Não foi possível criar o motorista.")
      toast.success("Motorista cadastrado. Entregue as credenciais por um canal seguro.")
      close()
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha ao cadastrar motorista.") }
    finally { setSaving(false) }
  }
  return <Dialog open={open} onOpenChange={(value) => !value && close()}><DialogContent><form onSubmit={submit}><DialogHeader><DialogTitle>Cadastrar motorista</DialogTitle><DialogDescription>O motorista acessa somente Coletas. Use uma senha exclusiva com pelo menos 12 caracteres.</DialogDescription></DialogHeader><div className="my-5 space-y-4"><Field id="driverName" label="Nome"><Input id="driverName" name="displayName" required /></Field><Field id="driverUsername" label="Usuário"><Input id="driverUsername" name="username" minLength={3} autoComplete="off" required /></Field><Field id="driverPassword" label="Senha"><Input id="driverPassword" name="password" type="password" minLength={12} autoComplete="new-password" required /></Field></div><DialogFooter><Button type="button" variant="outline" onClick={close}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? "Cadastrando..." : "Criar acesso"}</Button></DialogFooter></form></DialogContent></Dialog>
}

function LoginScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const usernameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const viewport = window.visualViewport
    const updateViewport = () => {
      document.documentElement.style.setProperty("--login-viewport-height", `${viewport?.height ?? window.innerHeight}px`)
    }
    updateViewport()
    viewport?.addEventListener("resize", updateViewport)
    viewport?.addEventListener("scroll", updateViewport)
    window.addEventListener("orientationchange", updateViewport)
    return () => {
      viewport?.removeEventListener("resize", updateViewport)
      viewport?.removeEventListener("scroll", updateViewport)
      window.removeEventListener("orientationchange", updateViewport)
      document.documentElement.style.removeProperty("--login-viewport-height")
    }
  }, [])

  useEffect(() => {
    if (window.matchMedia("(min-width: 801px)").matches) usernameRef.current?.focus()
  }, [])

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setLoading(true)
    setError("")
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: String(form.get("username") ?? ""), password: String(form.get("password") ?? "") }),
      })
      const result = await response.json() as { user?: AuthUser; error?: string }
      if (!response.ok || !result.user) throw new Error(result.error ?? "Não foi possível entrar.")
      onAuthenticated(result.user)
      toast.success(`Bem-vindo, ${result.user.displayName}.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível entrar.")
    } finally {
      setLoading(false)
    }
  }

  return <main className="login-page"><section className="login-brand"><div className="login-brand-mark"><Image src={origemLogoUrl} alt="Logo da Origem Gestão" width={96} height={96} unoptimized /></div><div><span>Operação conectada</span><h1>Origem Gestão</h1><p>Contratos, coletas, leiras e decisões operacionais em um ambiente seguro.</p></div><div className="login-trust"><ShieldCheck /><span><strong>Acesso controlado</strong><small>Perfis e permissões por usuário</small></span></div></section><section className="login-panel"><form onSubmit={login} onFocusCapture={(event) => { if (window.matchMedia("(max-width: 800px)").matches && event.target instanceof HTMLElement) window.setTimeout(() => event.target.scrollIntoView({ block: "center", behavior: "smooth" }), 220) }}><div className="login-heading"><div className="login-lock"><LockKeyhole /></div><span>Área restrita</span><h2>Entrar no sistema</h2><p>Use suas credenciais para acessar a central operacional.</p></div><div className="login-fields"><div><Label htmlFor="username">Usuário</Label><Input ref={usernameRef} id="username" name="username" autoComplete="username" enterKeyHint="next" placeholder="Digite seu usuário" required /></div><div><Label htmlFor="password">Senha</Label><div className="password-field"><Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" enterKeyHint="go" placeholder="Digite sua senha" required /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>{showPassword ? <EyeOff /> : <Eye />}</button></div></div>{error && <div className="login-error" role="alert"><CircleAlert />{error}</div>}<Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? <><RefreshCw className="animate-spin" />Entrando...</> : <>Entrar<ChevronRight /></>}</Button></div><p className="login-help">Acesso destinado à equipe autorizada da Origem Compostagem.</p></form></section></main>
}

function Heading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return action ? <div className="mb-5 flex flex-wrap justify-end gap-3">{action}</div> : null
}

function Metric({ icon: Icon, label, value, detail, tone }: { icon: LucideIcon; label: string; value: number | string; detail: string; tone: string }) {
  return <article className="metric"><div className={`metric-icon ${tone}`}><Icon /></div><div>
    <p className="text-sm font-medium text-stone-500">{label}</p><p className="mt-1 font-display text-3xl font-bold text-forest-950">{value}</p><p className="mt-1 text-xs text-stone-500">{detail}</p>
  </div></article>
}

function Dashboard({ contracts, piles, collections, today: todayKey, currentTime, threshold, margin, classify, expiring, pending, critical, go, measure }: {
  contracts: Contract[]; piles: Pile[]; collections: Collection[]; today: string; currentTime: Date; threshold: number; margin: number; classify: (n: number) => string;
  expiring: Contract[]; pending: Collection[]; critical: Pile[];
  go: (v: View) => void; measure: (id: number) => void
}) {
  const allowed=useAccess();
  const today = collections.filter((collection) => collection.date === todayKey)
  const done = today.filter((collection) => collection.status === "Realizada").length
  const {settings}=useSystemSettings();
  const { totalKg, avoidedGasKg } = environmentalMetrics(collections,settings.environmental)
  const formatKg = (value: number) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`
  const progress = today.length ? Math.round((done / today.length) * 100) : 0
  return <>
    <div className="mb-5 flex flex-wrap justify-end gap-3"><Button variant="outline" disabled={!allowed("coletas.ver")} onClick={()=>go("coletas")}>Abrir coletas</Button><Button disabled={!allowed("alertas.ver")} onClick={()=>go("alertas")}>Ver prioridades</Button></div>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={Truck} label="Coletas de hoje" value={today.length} detail={`${done} já concluída(s)`} tone="orange" />
      <Metric icon={Thermometer} label="Leiras monitoradas" value={piles.length} detail={`${critical.length} exigem ação`} tone="green" />
      <Metric icon={FileSignature} label="Contratos ativos" value={contracts.filter((c) => ["active", "expiring", "expired"].includes(c.status)).length} detail={`${expiring.length} exigem decisão`} tone="brown" />
      <Metric icon={Recycle} label="Resíduo coletado" value={formatKg(totalKg)} detail="pesagens registradas" tone="cream" />
    </section>
    <section className="priority"><div className="flex items-start gap-3"><div className="priority-icon"><AlertTriangle /></div><div>
      <p className="font-semibold text-clay-950">Há ações prioritárias</p>
      <p className="mt-1 text-sm text-clay-800">{critical.length} leira(s) exigem medição ou revolvimento e {pending.length} coleta(s) estão atrasadas.</p>
    </div></div><Button disabled={!allowed("alertas.ver")} onClick={() => go("alertas")} className="bg-clay-700 hover:bg-clay-800">Ver alertas</Button></section>
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
      <Panel title="Roteiro de hoje" subtitle="Próximas paradas da operação" action={<Button variant="outline" size="sm" disabled={!allowed("coletas.ver")} onClick={() => go("coletas")}>Agenda completa</Button>}><div className="route-timeline">{today.slice(0,4).map((collection,index) => <div key={collection.id} className="route-stop"><div className="stop-time">{collection.time}</div><div className="stop-line"><span>{index + 1}</span></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><strong>{collection.client}</strong><Badge variant="outline" className={collectionTone(collection.status)}>{collection.status}</Badge></div><small>{collection.route} • {collection.bombs > 0 ? `${collection.bombs} ${collection.bombType}` : "Coleta programada"}</small></div></div>)}</div></Panel>
      <Panel title="Saúde do pátio" subtitle={`Faixa ideal: ${temperatureRange(threshold, margin).min}°C a ${temperatureRange(threshold, margin).max}°C`} action={<Button variant="outline" size="sm" disabled={!allowed("leiras.ver")} onClick={() => go("leiras")}>Abrir pátio</Button>}><div className="yard-overview">{piles.map((pile) => { const state = pile.unmeasured ? "Sem medição" : classify(pile.temperature); return <button key={pile.id} className={`yard-dot ${pile.unmeasured ? "unmeasured" : state === "Fora da faixa" ? "critical" : "stable"}`} disabled={!allowed("leiras.medir")} onClick={() => measure(pile.id)}><span>L{pile.id}</span><strong>{pile.unmeasured ? "—" : `${pile.temperature.toFixed(1)}°`}</strong></button>})}</div><div className="yard-legend"><span><i className="stable" />Dentro da faixa</span><span><i className="critical" />Fora da faixa</span></div></Panel>
    </div>
    <div className="mt-5 grid gap-5 lg:grid-cols-2"><Panel title="Contratos em decisão" subtitle="Prazo de 30 dias para agir" action={<Button variant="outline" size="sm" disabled={!allowed("contratos.ver")} onClick={() => go("contratos")}>Ver contratos</Button>}><div className="divide-y divide-[#F0E6D8]">{expiring.map((contract) => <div key={contract.id} className="decision-row"><div><strong>{contract.tradeName || contract.legalName}</strong><small>Vencimento em {formatIsoDate(contract.endDate)}</small></div><Badge className="bg-[#FFF0E6] text-[#B94E20]">Ação necessária</Badge></div>)}{expiring.length === 0 && <div className="p-6 text-center text-sm text-stone-500">Nenhum contrato exige decisão agora.</div>}</div></Panel><Panel title="Indicadores ambientais" subtitle="Atualizados pelas pesagens das coletas encerradas"><div className="impact-inline environmental-real"><div><Recycle /><strong>{formatKg(totalKg)}</strong><small>Total de material coletado</small></div><div><Waves /><strong>{formatKg(avoidedGasKg)}</strong><small>Gases evitados (estimativa)</small></div></div><p className="px-5 pb-4 text-sm text-stone-500">Estimativa pela fórmula configurada: (total coletado × 0,40) × 0,77.</p></Panel></div>
  </>
}

function Panel({ title, subtitle, action, children }: { title: string; subtitle: string; action?: ReactNode; children: ReactNode }) {
  return <section className="panel"><div className="panel-header"><div><h2 className="panel-title">{title}</h2><p className="panel-subtitle">{subtitle}</p></div>{action}</div>{children}</section>
}

function PilesView({ piles, threshold, margin, canManage, add, classify, config, measure, history, turn, remove }: {
  piles: Pile[]; threshold: number; margin: number; canManage: boolean; add: () => void; classify: (n: number) => string;
  config: () => void; measure: (id: number) => void; history: (id: number) => void; turn: (id: number) => void; remove: (pile: Pile) => void
}) {
  const allowed=useAccess();
  const {settings}=useSystemSettings();
  return <><Heading eyebrow="Pátio de compostagem" title="Leiras" description={`Faixa ideal: ${temperatureRange(threshold, margin).min}°C a ${temperatureRange(threshold, margin).max}°C (base ${threshold}°C ± ${margin}°C).`} action={<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={config} disabled={!canManage}><Settings2 />Configurar regra</Button>{allowed("leiras.criar") && <Button onClick={add}><Plus />Adicionar leira</Button>}</div>} />
    {!canManage && <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">Você pode consultar a regra de temperatura.</div>}
    <section className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-4">{[...piles].sort((a, b) => a.id - b.id).map((p) => {
      const status = p.unmeasured ? "Sem medição" : classify(p.temperature); const tone = p.unmeasured ? "unmeasured" : status === "Fora da faixa" ? "critical" : "stable"
      return <article key={p.id} className={`pile-card flex flex-col ${tone}`}><div className="flex items-start justify-between"><div><p className="text-sm font-bold uppercase tracking-wider opacity-70">Leira {p.id}{p.name && <span className="mt-1 block text-xs font-normal normal-case">{p.name}</span>}</p><p className="mt-3 font-display text-4xl font-bold">{p.unmeasured ? "—" : `${p.temperature.toFixed(1)}°C`}</p></div><div className="flex items-center gap-2"><Badge variant="outline" className="border-current bg-white/60">{status}</Badge>{allowed("leiras.excluir") && <Button size="icon-sm" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800" aria-label={`Excluir leira ${p.id}`} onClick={() => remove(p)}><Trash2 /></Button>}</div></div><div className="mt-6 grid grid-cols-2 gap-3"><Detail icon={Waves} label="Umidade" value={p.unmeasured ? "—" : `${p.humidity}%`} /><Detail icon={RotateCcw} label="Revolvida" value={p.turnedAt} /></div><p className="mt-3 min-h-5 text-sm font-semibold text-red-700">{pileTurningOverdue(p,settings.alerts.pileTurningDays) ? "Revolvimento em atraso" : ""}</p><p className="mt-4 text-xs opacity-70">Última medição: {p.measuredAt}</p><div className="mt-auto grid grid-cols-2 pt-5 gap-2"><Button size="sm" variant="outline" className="border-current/20 bg-white/60" disabled={!allowed("leiras.medir")} onClick={() => measure(p.id)}><Gauge />Medir</Button><Button size="sm" variant="outline" className="border-current/20 bg-white/60" disabled={!allowed("leiras.historico")} onClick={() => history(p.id)}><History />Histórico ({p.history.length})</Button>{allowed("leiras.revolver") && <Button size="sm" className="col-span-2 bg-clay-700 hover:bg-clay-800" onClick={() => turn(p.id)}><RotateCcw />Revolver</Button>}</div></article>
    })}</section>
  </>
}

function PileHistoryDialog({ pile, close, measure }: { pile?: Pile; close: () => void; measure: (id: number) => void }) {
  const allowed=useAccess();
  return <Dialog open={Boolean(pile)} onOpenChange={(open) => { if (!open) close() }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
    <DialogHeader><DialogTitle>Histórico — Leira {pile?.id}</DialogTitle><DialogDescription>Temperatura e umidade registradas ao longo do tempo. Horários de Cuiabá.</DialogDescription></DialogHeader>
    {pile?.history.length ? <ol className="my-4 space-y-3" aria-label={`Medições da leira ${pile.id}`}>{pile.history.map((item, index) => {
      const recordedAt = /^\d{4}-\d{2}-\d{2}T/.test(item.recordedAt) ? businessDateTime(new Date(item.recordedAt)) : item.recordedAt
      return <li key={item.id} className="rounded-xl border border-[#E9DAC8] bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><History className="size-4 text-clay-700" /><time dateTime={item.recordedAt} className="text-sm font-semibold text-clay-950">{recordedAt}</time></div>{index === 0 && <Badge variant="outline">Mais recente</Badge>}</div><div className="mt-3 flex flex-wrap gap-4 text-sm text-clay-950"><span><strong>{item.temperature.toFixed(1)}°C</strong> temperatura</span><span><strong>{item.humidity}%</strong> umidade</span></div>{item.observation && <p className="mt-2 whitespace-pre-wrap text-sm text-clay-800">{item.observation}</p>}<p className="mt-2 text-xs text-clay-700">Registrado por: {item.recordedBy}</p></li>
    })}</ol> : <p className="my-6 rounded-xl border border-dashed border-[#E9DAC8] p-6 text-center text-sm text-clay-800">Ainda não há medições no histórico desta leira. A leitura demonstrativa exibida no cartão não é um registro histórico.</p>}
    <DialogFooter><Button variant="outline" onClick={close}>Fechar</Button>{pile && <Button disabled={!allowed("leiras.medir")} onClick={() => measure(pile.id)}><Plus />Nova medição</Button>}</DialogFooter>
  </DialogContent></Dialog>
}

function Detail({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return <div className="pile-detail"><Icon /><span>{label}<strong>{value}</strong></span></div>
}

function WeighingsView({ collections, weigh }: { collections: Collection[]; weigh: (collection: Collection) => void }) {
  const allowed=useAccess();
  const visible = collections.filter((item) => item.status !== "Realizada").sort((a, b) => Number(b.status === "Atrasada") - Number(a.status === "Atrasada") || a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  return <><Heading eyebrow="Baixa das coletas" title="Pesagens" description="Finalize cada coleta com o peso em kg ou a justificativa de não realização. As encerradas ficam no histórico de Coletas." />
    <div className="agenda-summary"><div><Scale /><span>Aguardando baixa<strong>{visible.length}</strong></span></div><div><CircleAlert /><span>Atrasadas<strong>{visible.filter((item) => item.status === "Atrasada").length}</strong></span></div><div><Clock3 /><span>Agendadas<strong>{visible.filter((item) => item.status === "Agendada").length}</strong></span></div></div>
    <section className="panel mt-5 overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Cliente</TableHead><TableHead>Data e horário</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ação</TableHead></TableRow></TableHeader><TableBody>{visible.map((item) => <TableRow key={item.id}><TableCell className="font-semibold">{item.client}</TableCell><TableCell>{formatDate(item.date)}, {item.time}</TableCell><TableCell><Badge variant="outline" className={collectionTone(item.status)}>{item.status}</Badge></TableCell><TableCell className="text-right"><Button size="sm" disabled={!allowed("pesagens.baixar")} onClick={() => weigh(item)}><Scale />Finalizar coleta</Button></TableCell></TableRow>)}{!visible.length && <TableRow><TableCell colSpan={4} className="h-28 text-center text-stone-500">Nenhuma coleta aguardando baixa. Consulte o histórico na aba Coletas.</TableCell></TableRow>}</TableBody></Table></section></>
}

function CollectionsView({ collections, canManage, driver, addCollection, editCollection, removeCollection }: { collections: Collection[]; canManage: boolean; driver: boolean; addCollection: () => void; editCollection: (collection: Collection) => void; removeCollection: (collection: Collection) => void }) {
  const allowed=useAccess();
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("Todos")
  const filtered = collectionQueue(collections, status, query, driver)
  return <><Heading eyebrow="Logística" title="Coletas" description="Fila completa de coletas. Atrasadas primeiro, seguidas das próximas agendadas. A baixa é feita em Pesagens." action={allowed("coletas.criar") && <Button onClick={addCollection}><Plus />Nova coleta</Button>} />
    <div className="agenda-toolbar mt-5"><div className="flex flex-1 flex-wrap gap-2"><Input aria-label="Buscar coleta" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar coleta" className="w-full sm:flex-1" /><Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filtrar status das coletas" className="w-full sm:w-[210px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Todos">Todas em aberto</SelectItem><SelectItem value="Agendada">Agendadas</SelectItem><SelectItem value="Atrasada">Atrasadas</SelectItem>{!driver && <SelectItem value="Realizada">Realizadas</SelectItem>}</SelectContent></Select></div></div>
    <div className="collection-grid mt-5">{filtered.map((collection, index) => <CollectionCard key={collection.id} collection={collection} index={index} showDate canManage={canManage} driver={driver} edit={editCollection} remove={removeCollection} />)}{!filtered.length && <div className="empty-agenda"><CalendarDays /><h3>Nenhuma coleta encontrada</h3><p>Revise a busca ou o filtro de status.</p></div>}</div></>
}

function CollectionCard({ collection, index, showDate, canManage, driver, edit, remove }: { collection: Collection; index: number; showDate: boolean; canManage: boolean; driver: boolean; edit: (collection: Collection) => void; remove: (collection: Collection) => void }) {
  const allowed=useAccess();
  return <article className={`collection-card status-${collection.status.toLowerCase()}`}><div className="collection-sequence">{index + 1}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-xl font-bold text-forest-950">{collection.client}</h3><Badge variant="outline" className={collectionTone(collection.status)}>{collection.status}</Badge></div><p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-medium text-stone-600"><PackageOpen className="size-4 text-forest-700" />{collection.bombs > 0 ? `${collection.bombs} ${collection.bombType}` : "Coleta programada"}<span className="text-stone-300">•</span><Clock3 className="size-4 text-forest-700" />{showDate && `${formatDate(collection.date)}, `}{collection.time}</p></div><Badge variant="secondary" className="gap-1"><Repeat2 />{collection.recurrence}</Badge></div><div className="collection-info"><div><MapPin /><span>{collection.route && <strong>{collection.route}</strong>}<small>{collection.address}</small></span></div>{collection.accessInstructions && <div><ClipboardCheck /><span><strong>Instruções de acesso</strong><small>{collection.accessInstructions}</small></span></div>}{collection.whatsapp && <div><MessageCircle /><span><strong>{collection.contactName || "Contato"}</strong><a href={`https://wa.me/${collection.whatsapp}`} target="_blank" rel="noreferrer">Abrir WhatsApp<ExternalLink /></a></span></div>}</div>{collection.status === "Realizada" && <div className="collection-note"><Scale />{collection.outcome === "sem_exito" ? "Sem êxito — tentativa encerrada" : `${collection.weight?.toLocaleString("pt-BR")} kg coletados`}{collection.closedAt && ` • ${businessDateTime(new Date(collection.closedAt))}`}{collection.closedBy && ` • ${collection.closedBy}`}</div>}{collection.note && <div className="collection-note"><CircleAlert />{collection.note}</div>}<div className="collection-actions">{allowed("coletas.editar") && <Button size="sm" variant="outline" onClick={() => edit(collection)}><Pencil />Editar</Button>}{allowed("coletas.editar") && collection.status === "Agendada" && <Button size="sm" variant="outline" onClick={() => edit(collection)}><CalendarClock />Reagendar</Button>}{canManage && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => remove(collection)}><Trash2 />Excluir</Button>}</div></div></article>
}

function AlertsView({ expiring, piles, pending, acknowledged, keys, classify, go }: { expiring: Contract[]; piles: Pile[]; pending: Collection[]; acknowledged: Set<string>; keys: { contratos: string[]; leiras: string[]; coletas: string[] }; classify: (temperature: number) => string; go: (v: View) => void }) {
  const {settings}=useSystemSettings();
  const contracts = expiring.map((contract, index) => ({ contract, key: keys.contratos[index] }))
  const monitoredPiles = piles.map((pile, index) => ({ pile, key: keys.leiras[index] }))
  const collections = pending.map((collection, index) => ({ collection, key: keys.coletas[index] }))
  const total = contracts.length + monitoredPiles.length + collections.length
  const required = contracts.filter(({ contract }) => contract.status === "expired").length
  return <><Heading eyebrow="Central de alertas" title={`${total} ${total === 1 ? "ocorrência ativa" : "ocorrências ativas"}`} description={required ? `${required} contrato(s) vencido(s) permanecem sinalizados até que uma ação seja registrada. Os demais avisos já foram reconhecidos ao abrir esta página.` : "Os avisos desta página foram reconhecidos automaticamente. As situações continuam disponíveis para acompanhamento nos respectivos módulos."} />
    <div className="grid gap-4 lg:grid-cols-3">
      <AlertGroup title="Contratos" icon={FileSignature} tone="amber" count={contracts.length} open={() => go("contratos")} buttonLabel="Abrir contratos">{contracts.map(({ contract, key }) => <AlertItem key={key} title={contract.tradeName || contract.legalName} detail={`${contract.status === "expired" ? "Vencido desde" : "Vence em"} ${formatIsoDate(contract.endDate)}`} state={contract.status === "expired" ? "required" : acknowledged.has(key) ? "seen" : "new"} />)}</AlertGroup>
      <AlertGroup title="Leiras" icon={Thermometer} tone="red" count={monitoredPiles.length} open={() => go("leiras")} buttonLabel="Abrir pátio">{monitoredPiles.map(({ pile, key }) => <AlertItem key={key} title={`Leira ${pile.id}`} detail={`${pile.temperature.toFixed(1)}°C — ${classify(pile.temperature) === "Fora da faixa" ? "fora da faixa ideal" : "dentro da faixa ideal"}${pileTurningOverdue(pile,settings.alerts.pileTurningDays)?" — revolvimento em atraso":""}`} state={acknowledged.has(key) ? "seen" : "new"} />)}</AlertGroup>
      <AlertGroup title="Coletas" icon={Truck} tone="blue" count={collections.length} open={() => go("coletas")} buttonLabel="Abrir agenda">{collections.map(({ collection, key }) => <AlertItem key={key} title={collection.client} detail={collection.note} state={acknowledged.has(key) ? "seen" : "new"} />)}</AlertGroup>
    </div>
  </>
}

function AlertGroup({ title, icon: Icon, tone, count, open, buttonLabel, children }: { title: string; icon: LucideIcon; tone: string; count: number; open: () => void; buttonLabel: string; children: ReactNode }) {
  return <Panel title={title} subtitle={`${count} ocorrência(s) ativa(s)`} action={<div className={`alert-icon ${tone}`}><Icon /></div>}><div className="divide-y divide-stone-100">{children}{count === 0 && <div className="p-6 text-center"><CheckCircle2 className="mx-auto size-7 text-emerald-600" /><p className="mt-2 text-sm text-stone-500">Nenhuma ocorrência ativa</p></div>}</div><div className="p-4"><Button variant="outline" className="w-full" onClick={open}>{buttonLabel}</Button></div></Panel>
}
function AlertItem({ title, detail, state }: { title: string; detail: string; state: "new" | "seen" | "required" }) {
  return <div className="flex items-start gap-3 px-5 py-4"><ClipboardCheck className="mt-0.5 size-4 shrink-0 text-stone-400" /><div className="min-w-0 flex-1"><p className="font-semibold text-forest-950">{title}</p><p className="mt-1 text-sm text-stone-500">{detail}</p></div><Badge variant="outline" className={state === "required" ? "border-red-200 bg-red-50 text-red-700" : state === "seen" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}>{state === "required" ? "Ação obrigatória" : state === "seen" ? "Visualizado" : "Novo"}</Badge></div>
}

function ImpactView() {
  const months = [{ label: "Abr", value: 52 }, { label: "Mai", value: 68 }, { label: "Jun", value: 61 }, { label: "Jul", value: 79 }, { label: "Ago", value: 88 }, { label: "Set", value: 73 }]
  return <><Heading eyebrow="Economia circular" title="Adubo e impacto" description="Transforme a operação em indicadores claros para clientes, relatórios e decisões comerciais." />
    <div className="impact-hero"><div><Badge className="bg-white/15 text-white">Impacto acumulado</Badge><h2>Resíduo que deixa de ser problema<br />e volta para a terra.</h2><p>Indicadores demonstrativos do ciclo completo da Origem Compostagem.</p></div><div className="impact-big-number"><strong>658,4</strong><span>toneladas desviadas<br />do aterro sanitário</span></div></div>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><ImpactMetric icon={Recycle} value="658,4 t" label="Resíduo recebido" change="+11,8% no mês" /><ImpactMetric icon={Sprout} value="312,6 t" label="Adubo produzido" change="47,5% de conversão" /><ImpactMetric icon={Scale} value="84,2 t" label="Volume neste mês" change="Meta mensal: 90 t" /><ImpactMetric icon={Building2} value="26" label="Clientes ativos" change="3 novos no trimestre" /></section>
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_.8fr]"><Panel title="Resíduo processado por mês" subtitle="Toneladas recebidas na operação"><div className="impact-chart">{months.map((month) => <div key={month.label}><span style={{ height: `${month.value}%` }}><i>{month.value}t</i></span><small>{month.label}</small></div>)}</div></Panel><Panel title="Estoque de adubo" subtitle="Disponibilidade atual por estágio"><div className="stock-list"><div><span className="stock-icon ready"><Sprout /></span><p>Pronto para venda<small>Produto finalizado</small></p><strong>4,2 t</strong></div><div><span className="stock-icon curing"><Clock3 /></span><p>Em maturação<small>Previsão: 12 dias</small></p><strong>1,8 t</strong></div><div><span className="stock-icon packed"><PackageOpen /></span><p>Ensacado<small>Unidades de 10 kg</small></p><strong>640</strong></div></div></Panel></div>
    <section className="impact-note"><ShieldCheck /><div><strong>Dados auditáveis para relatórios ESG</strong><p>As medições de coleta, processamento e saída de adubo formam a base para comprovar o impacto ambiental entregue a cada cliente.</p></div></section>
  </>
}

function ImpactMetric({ icon: Icon, value, label, change }: { icon: LucideIcon; value: string; label: string; change: string }) {
  return <article className="impact-metric"><div><Icon /></div><p>{label}</p><strong>{value}</strong><small>{change}</small></article>
}

function AuditView({ entries: localEntries }: { entries: AuditEntry[] }) {
  const [selected, setSelected] = useState<AuditEntry | null>(null)
  const [remoteEntries, setRemoteEntries] = useState<AuditEntry[]>([])
  const [remoteError, setRemoteError] = useState("")
  useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      try { const response = await fetch("/api/audit", { cache: "no-store" }); if (!response.ok) throw new Error(); const data = await response.json(); if (!cancelled) { setRemoteEntries(data.entries); setRemoteError("") } }
      catch { if (!cancelled) setRemoteError("Não foi possível carregar a auditoria do banco. Exibindo os registros locais; nova tentativa em 30 segundos.") }
    }
    void refresh(); const timer = window.setInterval(() => void refresh(), 30_000)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [])
  const entries = [...localEntries, ...remoteEntries].sort((a, b) => (auditEntryDate(b)?.getTime() ?? 0) - (auditEntryDate(a)?.getTime() ?? 0))
  const [category, setCategory] = useState<AuditCategory | "Todos">("Todos")
  const [actor, setActor] = useState("Todos")
  const [period, setPeriod] = useState("30")
  const [query, setQuery] = useState("")
  const [referenceTime, setReferenceTime] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setReferenceTime(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const actors = Array.from(new Set(entries.map((entry) => entry.user))).sort()
  const today = businessDateKey(referenceTime)
  const visible = entries.filter((entry) => {
    const text = `${entry.action} ${entry.detail} ${entry.user} ${entry.category}`.toLowerCase()
    const date = auditEntryDate(entry)
    const withinPeriod = period === "Todos" || !date || (referenceTime.getTime() - date.getTime()) <= Number(period) * 86_400_000
    return (category === "Todos" || entry.category === category) && (actor === "Todos" || entry.user === actor) && withinPeriod && text.includes(query.trim().toLowerCase())
  })
  const todayCount = entries.filter((entry) => {
    const date = auditEntryDate(entry)
    return date ? businessDateKey(date) === today : false
  }).length
  const clearFilters = () => { setCategory("Todos"); setActor("Todos"); setPeriod("30"); setQuery("") }
  return <><Heading eyebrow="Governança operacional" title="Auditoria" description="Acompanhe quem alterou cada informação, quando a mudança ocorreu e qual módulo foi afetado." />
    {remoteError && <p role="alert" className="mb-4 text-red-700">{remoteError}</p>}<div className="audit-summary"><article><History /><span>Registros totais<strong>{entries.length}</strong></span></article><article><CalendarDays /><span>Alterações hoje<strong>{todayCount}</strong></span></article><article><ListFilter /><span>Resultados exibidos<strong>{visible.length}</strong></span></article></div>
    <section className="audit-workspace">
      <div className="audit-filters"><div className="audit-search"><Search /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar ação, detalhe ou responsável" /></div><Select value={category} onValueChange={(value) => setCategory(value as AuditCategory | "Todos")}><SelectTrigger><ListFilter /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Todos">Todos os módulos</SelectItem>{(["Coletas", "Rotas", "Leiras", "Contratos", "Configuração", "Geral"] as AuditCategory[]).map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select><Select value={actor} onValueChange={setActor}><SelectTrigger><Users /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Todos">Todos os responsáveis</SelectItem>{actors.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select><Select value={period} onValueChange={setPeriod}><SelectTrigger><CalendarClock /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="7">Últimos 7 dias</SelectItem><SelectItem value="30">Últimos 30 dias</SelectItem><SelectItem value="90">Últimos 90 dias</SelectItem><SelectItem value="Todos">Todo o período</SelectItem></SelectContent></Select><Button variant="ghost" onClick={clearFilters}><RotateCcw />Limpar</Button></div>
      <div className="audit-table-head"><span>Data e hora</span><span>Atividade</span><span>Módulo</span><span>Responsável</span></div>
      <div className="audit-rows">{visible.map((entry) => { const occurred = auditDateParts(entry); return <button type="button" key={entry.id} className="audit-row w-full text-left" aria-haspopup="dialog" onClick={() => setSelected(entry)}><time dateTime={entry.at}><strong>{occurred.date}</strong><span>{occurred.time}</span></time><div className="audit-event"><span><History /></span><div><strong>{entry.action}</strong><p>{entry.detail}</p></div></div><Badge variant="outline" className={`audit-category audit-${entry.category.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`}>{entry.category}</Badge><div className="audit-actor"><span>{entry.user.slice(0, 1).toUpperCase()}</span><strong>{entry.user}</strong></div></button>})}{visible.length === 0 && <div className="audit-empty"><Search /><strong>Nenhum registro encontrado</strong><p>Revise a busca ou limpe os filtros para consultar todo o histórico.</p><Button variant="outline" onClick={clearFilters}>Limpar filtros</Button></div>}</div>
    </section>
    {selected && <AuditEventDetails entry={selected} occurred={auditDateParts(selected)} close={() => setSelected(null)} />}
  </>
}

function ConfigDialog({ open, close, threshold, margin, save }: { open: boolean; close: (v: boolean) => void; threshold: number; margin: number; save: (e: FormEvent<HTMLFormElement>) => void }) {
  const [base, setBase] = useState(String(threshold))
  const [tolerance, setTolerance] = useState(String(margin))
  const range = temperatureRange(Number(base), Number(tolerance))
  return <Dialog open={open} onOpenChange={close}><DialogContent><form onSubmit={save}><DialogHeader><DialogTitle>Regra de temperatura</DialogTitle><DialogDescription>Informe a justificativa para registrar a alteração no histórico.</DialogDescription></DialogHeader><div className="my-6 grid gap-5 sm:grid-cols-2"><Field id="threshold" label="Valor base (°C)"><Input id="threshold" name="threshold" type="number" min="20" max="80" step="0.1" value={base} onChange={(event) => setBase(event.target.value)} required /></Field><Field id="margin" label="Margem (± °C)"><Input id="margin" name="margin" type="number" min="0" max="15" step="0.1" value={tolerance} onChange={(event) => setTolerance(event.target.value)} required /></Field><Field id="reason" label="Justificativa da alteração" wide><Textarea id="reason" name="reason" placeholder="Explique por que a regra está sendo alterada" required /></Field><div className="rounded-xl bg-[#FFF0E6] p-3 text-sm text-[#9C431F] sm:col-span-2"><strong>Classificação automática:</strong> verde entre {range.min}°C e {range.max}°C, incluindo os limites; vermelho abaixo de {range.min}°C ou acima de {range.max}°C.</div></div><DialogFooter><Button type="button" variant="outline" onClick={() => close(false)}>Cancelar</Button><Button type="submit">Salvar e registrar</Button></DialogFooter></form></DialogContent></Dialog>
}

function MeasureDialog({ open, close, pile, save }: { open: boolean; close: (v: boolean) => void; pile: number; save: (e: FormEvent<HTMLFormElement>) => void }) {
  return <Dialog open={open} onOpenChange={close}><DialogContent><form onSubmit={save}><DialogHeader><DialogTitle>Registrar medição — Leira {pile}</DialogTitle><DialogDescription>Informe os dados observados no pátio.</DialogDescription></DialogHeader><div className="my-6 grid gap-5 sm:grid-cols-2"><Field id="temperature" label="Temperatura (°C)"><Input id="temperature" name="temperature" type="number" min="0" max="100" step="0.1" required /></Field><Field id="humidity" label="Umidade (%)"><Input id="humidity" name="humidity" type="number" min="0" max="100" required /></Field><Field id="observation" label="Observação" wide><Textarea id="observation" name="observation" placeholder="Opcional" /></Field></div><DialogFooter><Button type="button" variant="outline" onClick={() => close(false)}>Cancelar</Button><Button type="submit">Registrar medição</Button></DialogFooter></form></DialogContent></Dialog>
}

function CollectionDialog({ open, close, collection, routes, contracts, defaultDate, save }: {
  open: boolean; close: (value: boolean) => void; collection: Collection | "new" | null;
  routes: Route[]; contracts: Contract[]; defaultDate: string; save: (event: FormEvent<HTMLFormElement>) => void
}) {
  const current = collection === "new" ? null : collection
  const [client, setClient] = useState(current?.client ?? "")
  const [addressFields, setAddressFields] = useState<CollectionAddress>(current?.addressFields ?? emptyCollectionAddress())
  const [legacyAddress, setLegacyAddress] = useState(current && !completeCollectionAddress(current.addressFields ?? emptyCollectionAddress()) ? current.address : "")
  const [contactName,setContactName]=useState(current?.contactName ?? "")
  const [inheritedCep,setInheritedCep]=useState(false)
  const [cepMessage,setCepMessage]=useState("")
  const [cepLoading,setCepLoading]=useState(false)
  const cepRequest=useRef<AbortController|null>(null)
  useEffect(()=>()=>cepRequest.current?.abort(),[])
  const changeCep = async (value:string) => {
    cepRequest.current?.abort(); setCepLoading(false); setCepMessage(""); setInheritedCep(false)
    const cep=formatCollectionCep(value)
    setAddressFields(previous=>({...previous,cep}))
    if(normalizeCep(cep).length!==8)return
    const controller=new AbortController();cepRequest.current=controller;setCepLoading(true)
    try {
      const response=await fetch(`/api/cep/${normalizeCep(cep)}`,{signal:controller.signal})
      const result=await response.json() as {street?:string;neighborhood?:string;city?:string;state?:string;error?:string}
      if(!response.ok)throw Error(result.error||"CEP não encontrado.")
      if(controller.signal.aborted)return
      setAddressFields(previous=>({...previous,street:result.street??"",neighborhood:result.neighborhood??"",city:result.city??"",state:result.state??""}))
      setCepMessage("Endereço consultado. Confira o número e o complemento.")
    } catch(error){if(!controller.signal.aborted)setCepMessage(error instanceof Error?error.message:"Não foi possível consultar o CEP.")}
    finally{if(!controller.signal.aborted)setCepLoading(false)}
  }
  const [whatsapp, setWhatsapp] = useState(current?.whatsapp ?? "")
  const [bombs,setBombs]=useState(String(current?.bombs ?? 0))
  const [bombType,setBombType]=useState(current?.bombType ?? "")
  const [capacity,setCapacity]=useState(current?.containerCapacity ?? "")
  const [frequency,setFrequency]=useState(current?.contractedFrequency ?? "")
  const [supplier,setSupplier]=useState(current?.containerSupplier ?? "")
  const [accessInstructions,setAccessInstructions]=useState(current?.accessInstructions ?? "")
  const [note,setNote]=useState(current?.note ?? "")
  const [selectedContract, setSelectedContract] = useState(() => current?.contractId ?? contracts.find((contract) => (contract.tradeName || contract.legalName) === current?.client)?.id ?? (current ? "legacy" : ""))
  const [directory,setDirectory]=useState<{id:string;legalName:string;tradeName?:string|null;phone:string;title:string;address:string;fields:CollectionAddress;legacyAddress:string;inheritedCep:boolean;contactName:string;drumQuantity:number;containerType:string;collectionFrequency:string;weeklyFrequency:number|null;capacity:string;supplier:string}[]>([]);
  useEffect(()=>{let live=true;fetch("/api/operations/clients",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(live)setDirectory(d.clients)}).catch(()=>{if(live)toast.error("Falha ao carregar os clientes da coleta.")});return()=>{live=false}},[]);
  const clientContracts=directory
  const selectClient = (id: string) => {
    setSelectedContract(id)
    const contract = clientContracts.find((item) => item.id === id)
    if (!contract) return
    setClient(contract.tradeName || contract.legalName)
    cepRequest.current?.abort();setCepLoading(false);setCepMessage("")
    setAddressFields({...contract.fields,cep:formatCollectionCep(contract.fields.cep)})
    setLegacyAddress(contract.legacyAddress)
    setInheritedCep(contract.inheritedCep)
    setContactName(contract.contactName)
    setWhatsapp(contract.phone)
    setBombs(String(contract.drumQuantity ?? 0))
    setBombType(contract.containerType ?? "")
    setCapacity(contract.capacity ?? "")
    setFrequency(contract.weeklyFrequency ? `${contract.weeklyFrequency} vez(es) por semana` : contract.collectionFrequency ?? "")
    setSupplier(contract.supplier ?? "")
    // Não transportar instruções ou observações de outro cliente.
    if(!current && id!==selectedContract){setAccessInstructions("");setNote("")}
  }
  return <Dialog open={open} onOpenChange={close}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><form key={current?.id ?? "new"} onSubmit={save}>
    <DialogHeader><DialogTitle>{collection === "new" ? "Adicionar nova coleta" : `Editar coleta — ${current?.client}`}</DialogTitle><DialogDescription>Selecione um cliente para aproveitar os dados operacionais do contrato. Confira os campos antes de agendar.</DialogDescription></DialogHeader>
    <div className="my-6 grid gap-4 sm:grid-cols-2">
      <Field id="collectionRegisteredClient" label="Buscar cliente cadastrado" wide><Select value={selectedContract} onValueChange={selectClient}><SelectTrigger id="collectionRegisteredClient" className="w-full"><SelectValue placeholder="Selecione um cliente" /></SelectTrigger><SelectContent>{selectedContract === "legacy" && <SelectItem value="legacy" disabled>Cliente do registro antigo: {current?.client}</SelectItem>}{clientContracts.map((contract) => <SelectItem key={contract.id} value={contract.id}>{contract.tradeName || contract.legalName} — {contract.title}</SelectItem>)}</SelectContent></Select>{clientContracts.length === 0 && <p className="text-xs text-stone-500">Cadastre um contrato e cliente antes de programar a coleta.</p>}</Field>
      <input type="hidden" name="collectionClient" value={client} /><input type="hidden" name="collectionContractId" value={selectedContract} />
      <Field id="collectionDate" label="Data"><Input id="collectionDate" name="collectionDate" autoFocus type="date" min="2024-01-01" max="2100-12-31" defaultValue={current?.date ?? defaultDate} required /></Field>
      <Field id="collectionTime" label="Horário"><Input id="collectionTime" name="collectionTime" type="time" defaultValue={current?.time ?? "09:00"} required /></Field>

      {legacyAddress && <Field id="collectionAddress" label="Endereço original da coleta — confira os campos abaixo" wide><Textarea id="collectionAddress" name="collectionAddress" value={legacyAddress} onChange={event=>setLegacyAddress(event.target.value)} /><p className="text-xs text-stone-600">Endereço original do contrato. Confira os campos preenchidos automaticamente; o texto será preservado se não for possível estruturá-lo completamente.</p></Field>}
      {collectionAddressKeys.map(([key,label])=><Field key={key} id={"collectionAddress."+key} label={label}><Input id={"collectionAddress."+key} name={"collectionAddress."+key} value={addressFields[key]} inputMode={key==="cep"?"numeric":undefined} maxLength={key==="cep"?9:key==="state"?2:undefined} onChange={event=>{if(key==="cep")void changeCep(event.target.value);else setAddressFields(previous=>({...previous,[key]:key==="state"?event.target.value.toUpperCase():event.target.value}))}} />{key==="cep"&&<p className="text-xs text-stone-600" aria-live="polite">{cepLoading?"Consultando CEP…":inheritedCep?"CEP herdado da sede: confirme se corresponde ao local da coleta.":cepMessage}</p>}</Field>)}
      <Field id="collectionContact" label="Nome do contato"><Input id="collectionContact" name="collectionContact" value={contactName} onChange={event=>setContactName(event.target.value)} /></Field>
      <Field id="collectionWhatsapp" label="WhatsApp"><Input id="collectionWhatsapp" name="collectionWhatsapp" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} placeholder="Telefone com DDD" /></Field>
      <Field id="collectionBombs" label="Quantidade de recipientes"><Input id="collectionBombs" name="collectionBombs" type="number" min="0" max="1000" step="1" value={bombs} onChange={event=>setBombs(event.target.value)} /></Field>
      <Field id="collectionBombType" label="Tipo de recipiente"><Input id="collectionBombType" name="collectionBombType" value={bombType} onChange={event=>setBombType(event.target.value)} /></Field>
      <Field id="collectionCapacity" label="Capacidade do recipiente"><Input id="collectionCapacity" name="collectionCapacity" value={capacity} onChange={event=>setCapacity(event.target.value)} /></Field>
      <Field id="collectionContractedFrequency" label="Frequência contratada"><Input id="collectionContractedFrequency" name="collectionContractedFrequency" value={frequency} readOnly /><p className="text-xs text-stone-600">Informativa: não cria coletas adicionais automaticamente.</p></Field>
      <Field id="collectionSupplier" label="Fornecedor dos recipientes"><Input id="collectionSupplier" name="collectionSupplier" value={supplier} readOnly /></Field>
      <Field id="collectionAccess" label="Instruções de acesso" wide><Textarea id="collectionAccess" name="collectionAccess" value={accessInstructions} onChange={event=>setAccessInstructions(event.target.value)} placeholder="Portão, responsável, local das bombonas..." /></Field>
      <Field id="collectionNote" label="Observação" wide><Textarea id="collectionNote" name="collectionNote" value={note} onChange={event=>setNote(event.target.value)} placeholder="Justificativa, ocorrência ou informação adicional" /></Field>
    </div>
    <p className="mb-5 text-sm text-stone-600">O status acompanha a data e o horário automaticamente. Para encerrar, acesse Pesagens e informe peso ou justificativa.</p>
    <DialogFooter><Button type="button" variant="outline" onClick={() => close(false)}>Cancelar</Button><Button type="submit" disabled={cepLoading}>{collection === "new" ? "Adicionar coleta" : "Salvar alterações"}</Button></DialogFooter>
  </form></DialogContent></Dialog>
}

function RouteDialog({ open, close, routes, collections, canManage, editing, setEditing, save, remove }: {
  open: boolean; close: (v: boolean) => void; routes: Route[]; collections: Collection[]; canManage: boolean;
  editing: Route | "new" | null; setEditing: (route: Route | "new" | null) => void;
  save: (event: FormEvent<HTMLFormElement>) => void; remove: (route: Route) => void
}) {
  const current = editing === "new" ? null : editing
  return <Dialog open={open} onOpenChange={(value) => { close(value); if (!value) setEditing(null) }}><DialogContent className="sm:max-w-2xl">
    {editing === null ? <>
      <DialogHeader><DialogTitle>Rotas de coleta</DialogTitle><DialogDescription>Cadastre uma nova rota ou edite as informações utilizadas nas coletas.</DialogDescription></DialogHeader>
      <div className="my-3 overflow-hidden rounded-xl border border-stone-200">
        <Table className="mobile-route-table"><TableHeader><TableRow><TableHead className="pl-4">Rota</TableHead><TableHead>Região atendida</TableHead><TableHead>Dia padrão</TableHead><TableHead className="pr-4 text-right">Ação</TableHead></TableRow></TableHeader><TableBody>
          {routes.map((route) => <TableRow key={route.id}><TableCell className="mobile-route-name pl-4"><p className="font-semibold text-forest-950">{route.name}</p><p className="text-xs text-stone-500">{collections.filter((item) => item.route === route.name).length} coleta(s)</p></TableCell><TableCell className="mobile-route-area">{route.area}</TableCell><TableCell className="mobile-route-day">{route.day}</TableCell><TableCell className="mobile-route-actions pr-4 text-right"><div className="flex justify-end gap-1"><Button size="icon-sm" variant="outline" onClick={() => setEditing(route)} aria-label={`Editar ${route.name}`}><Pencil /></Button>{canManage && <Button size="icon-sm" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => remove(route)} aria-label={`Excluir ${route.name}`}><Trash2 /></Button>}</div></TableCell></TableRow>)}
        </TableBody></Table>
      </div>
      <DialogFooter><Button type="button" variant="outline" onClick={() => close(false)}>Fechar</Button><Button type="button" onClick={() => setEditing("new")}><Plus />Nova rota</Button></DialogFooter>
    </> : <form key={current?.id ?? "new"} onSubmit={save}>
      <DialogHeader><DialogTitle>{editing === "new" ? "Adicionar nova rota" : `Editar ${current?.name}`}</DialogTitle><DialogDescription>Essas informações poderão ser usadas no planejamento das próximas coletas.</DialogDescription></DialogHeader>
      <div className="my-6 grid gap-4 sm:grid-cols-2">
        <Field id="routeName" label="Nome da rota" wide><Input id="routeName" name="routeName" defaultValue={current?.name ?? ""} placeholder="Ex.: Rota Oeste" required /></Field>
        <Field id="routeArea" label="Região ou bairros" wide><Input id="routeArea" name="routeArea" defaultValue={current?.area ?? ""} placeholder="Ex.: Zona Oeste e bairros próximos" required /></Field>
        <Field id="routeDay" label="Dia padrão" wide><Input id="routeDay" name="routeDay" defaultValue={current?.day ?? ""} placeholder="Ex.: Segunda e quarta" required /></Field>
      </div>
      <DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(null)}>Voltar</Button><Button type="submit">{editing === "new" ? "Adicionar rota" : "Salvar alterações"}</Button></DialogFooter>
    </form>}
  </DialogContent></Dialog>
}

function Field({ id, label, wide, children }: { id: string; label: string; wide?: boolean; children: ReactNode }) {
  return <div className={`space-y-2 ${wide ? "sm:col-span-2" : ""}`}><Label htmlFor={id}>{label}</Label>{children}</div>
}

function CollectionFinishDialog({ collection, close, save }: { collection: Collection | null; close: () => void; save: (item: Collection, outcome: string, note: string, weight: number | null,reason?:string) => Promise<void> }) {
  const {settings}=useSystemSettings();
  const [outcome, setOutcome] = useState("com_coleta")
  const [saving, setSaving] = useState(false)
  useEffect(() => { setOutcome("com_coleta") }, [collection?.id])
  return <Dialog open={Boolean(collection)} onOpenChange={(open) => { if (!open && !saving) close() }}><DialogContent><form onSubmit={async (event) => {
    event.preventDefault(); if (!collection || saving) return
    const form = new FormData(event.currentTarget); const complement = String(form.get("note") ?? "").trim(); const reason=String(form.get("reason")??""); const note=outcome==="sem_exito"?[reason,complement].filter(Boolean).join(" — "):complement; const weight = outcome === "com_coleta" ? Number(form.get("weight")) : null
    if (outcome === "com_coleta" && (!Number.isFinite(weight) || !weight || weight <= 0)) return toast.error("Informe o peso coletado maior que zero.")
    if (outcome === "sem_exito" && !settings.reasons.includes(reason)) return toast.error("Informe a justificativa da não coleta.")
    setSaving(true); try { await save(collection, outcome, complement, weight, reason) } finally { setSaving(false) }
  }}><DialogHeader><DialogTitle>Encerrar coleta — {collection?.client}</DialogTitle><DialogDescription>Informe o peso ou justifique a tentativa sem êxito. O registro ficará no histórico de Coletas.</DialogDescription></DialogHeader><div className="my-5 space-y-4"><Label htmlFor="finishOutcome">Resultado</Label><select id="finishOutcome" value={outcome} onChange={(event) => setOutcome(event.target.value)} className="h-11 w-full rounded-md border px-3"><option value="com_coleta">Com coleta — lançar peso</option><option value="sem_exito">Sem êxito — justificar</option></select>{outcome === "com_coleta" && <Field id="finishWeight" label="Peso coletado (kg)"><Input id="finishWeight" name="weight" type="number" min="0.01" step="0.01" required /></Field>}{outcome==="sem_exito"&&<Field id="finishReason" label="Motivo da não coleta"><select id="finishReason" name="reason" required className="h-11 w-full rounded-md border px-3" defaultValue=""><option value="" disabled>Selecione o motivo</option>{settings.reasons.map(r=><option key={r}>{r}</option>)}</select></Field>}<Field id="finishNote" label={outcome==="sem_exito"?"Complemento (opcional)":"Observação (opcional)"}><Textarea id="finishNote" name="note" /></Field></div><DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={close}>Cancelar</Button><Button disabled={saving} type="submit">{saving ? "Salvando..." : "Encerrar chamado"}</Button></DialogFooter></form></DialogContent></Dialog>
}

function AddPileDialog({ open, close, suggestedNumber, save }: { open: boolean; close: () => void; suggestedNumber: number; save: (event: FormEvent<HTMLFormElement>) => void }) {
  return <Dialog open={open} onOpenChange={(value) => !value && close()}><DialogContent><form onSubmit={save}><DialogHeader><DialogTitle>Adicionar leira</DialogTitle><DialogDescription>Cadastre uma nova leira ou reutilize o número de uma leira removida. A medição inicial é opcional.</DialogDescription></DialogHeader><div className="my-5 grid gap-4 sm:grid-cols-2"><Field id="pileNumber" label="Número da leira"><Input id="pileNumber" name="pileNumber" type="number" min="1" step="1" defaultValue={suggestedNumber} required /></Field><Field id="pileName" label="Nome (opcional)"><Input id="pileName" name="pileName" maxLength={80} placeholder="Ex.: Pátio norte" /></Field><Field id="initialTemperature" label="Temperatura inicial (°C)"><Input id="initialTemperature" name="initialTemperature" type="number" min="0" max="100" step="0.1" /></Field><Field id="initialHumidity" label="Umidade inicial (%)"><Input id="initialHumidity" name="initialHumidity" type="number" min="0" max="100" step="0.1" /></Field><p className="text-sm text-stone-500 sm:col-span-2">Para registrar a primeira medição, preencha temperatura e umidade. Deixe ambos em branco para criar a leira aguardando medição.</p></div><DialogFooter><Button type="button" variant="outline" onClick={close}>Cancelar</Button><Button type="submit"><Plus />Adicionar leira</Button></DialogFooter></form></DialogContent></Dialog>
}
