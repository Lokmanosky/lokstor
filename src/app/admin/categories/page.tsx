'use client';

import { useState, useEffect, useMemo } from 'react';
import { db } from '@/lib/firebase';
import {
  collection, onSnapshot, writeBatch, doc, addDoc, deleteDoc, updateDoc
} from 'firebase/firestore';
import {
  DndContext, DragOverlay, closestCorners, pointerWithin, rectIntersection,
  MouseSensor, TouchSensor, useSensor, useSensors, useDroppable,
  type CollisionDetection,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, arrayMove, rectSortingStrategy, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus, Trash2, GripVertical, Package, FolderOpen, Upload,
  Pencil, X, Check, Loader2, ImageOff, ChevronDown, ChevronUp, Zap, FolderInput
} from 'lucide-react';
import { logAdminActivity } from '@/lib/admin-logger';
import HeroPhrasesEditor from '@/components/admin/HeroPhrasesEditor';
import { CategoryIcon, CATEGORY_ICON_OPTIONS, resolveCategoryIcon } from '@/components/CategoryIcon';

interface StoreCategory {
  id: string; name: string; slug: string; emoji?: string; sortOrder: number; createdAt: number;
}
interface Prod {
  id: string; name: string; imageUrl?: string; image?: string;
  category?: string; type?: string; sortOrder?: number;
  price?: number; status?: string;
}

// ── Draggable product card ───────────────────────────────────────────────────
function ProdCard({ 
  prod, 
  isOverlay, 
  onQuickMove,
  isSelected,
  onToggleSelect,
  selectedCount,
}: { 
  prod: Prod; 
  isOverlay?: boolean; 
  onQuickMove?: (prod: Prod) => void;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  selectedCount?: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: 'prod:' + prod.id,
    data: { type: 'product', prod },
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const img = (prod.imageUrl || prod.image || '').replace(/^"+|"+$/g, '').trim();
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}
      className={'relative bg-[var(--admin-card)] border rounded-lg overflow-hidden group select-none cursor-grab active:cursor-grabbing touch-none transition-all duration-200 ' + (
        isOverlay ? 'shadow-2xl border-emerald-500 rotate-2 scale-105 z-50' :
        isDragging ? 'opacity-25 border-dashed border-[var(--admin-primary)] scale-95' :
        isSelected ? 'border-emerald-400 ring-2 ring-emerald-400/50 shadow-md' :
        'border-[var(--admin-border)] hover:border-[var(--admin-primary)]/60 hover:shadow-md'
      )}
    >
      {/* Multi-select checkbox */}
      {onToggleSelect && !isOverlay && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(prod.id);
          }}
          className={`absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-md border flex items-center justify-center transition-all cursor-pointer shadow-xs ${
            isSelected
              ? 'bg-emerald-500 border-emerald-400 text-white opacity-100 scale-105'
              : 'bg-black/60 border-white/60 text-transparent opacity-80 sm:opacity-60 group-hover:opacity-100 hover:border-emerald-400'
          }`}
          title={isSelected ? 'إلغاء تحديد المنتج' : 'تحديد المنتج لسحب عدة منتجات معاً'}
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </button>
      )}

      {/* Multi-drag counter badge on DragOverlay */}
      {isOverlay && selectedCount && selectedCount > 1 && (
        <div className="absolute top-1.5 right-1.5 z-20 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold shadow-md">
          {selectedCount} منتجات
        </div>
      )}

      {/* Quick Move Button for Mobile & Desktop */}
      {onQuickMove && !isOverlay && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onQuickMove(prod);
          }}
          className="absolute top-1 left-1 z-10 p-1.5 sm:p-1 rounded-md bg-black/70 sm:bg-black/50 text-white opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-xs hover:bg-[var(--admin-primary)] hover:text-[var(--admin-bg)]"
          title="نقل المنتج لقسم آخر سريعاً"
        >
          <FolderInput className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
        </button>
      )}

      <div className="aspect-square bg-[var(--admin-bg)] flex items-center justify-center overflow-hidden">
        {img
          ? <img src={img} alt={prod.name} className="w-full h-full object-contain" />
          : <ImageOff className="w-5 h-5 text-[var(--admin-text-muted)] opacity-30" />
        }
      </div>
      <div className="p-1.5">
        <p className="text-[10px] font-semibold text-[var(--admin-text)] line-clamp-2 leading-tight">{prod.name}</p>
        {prod.price !== undefined && (
          <p className="text-[9px] text-[var(--admin-primary)] font-bold mt-0.5">{prod.price} د.ج</p>
        )}
      </div>
    </div>
  );
}

// ── Category section (sortable) ──────────────────────────────────────────────
function CategorySection({
  cat, prods, onDelete, onRename, isOverlay, onQuickMove, onMoveUp, onMoveDown, isFirst, isLast,
  selectedProdIds, onToggleSelect, onToggleSelectAll,
}: {
  cat: StoreCategory; prods: Prod[]; onDelete: () => void;
  onRename: (name: string, emoji: string) => void; isOverlay?: boolean;
  onQuickMove?: (prod: Prod) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  selectedProdIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: (ids: string[]) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: 'cat:' + cat.id,
    data: { type: 'category', cat },
  });
  const { setNodeRef: setDropRef, isOver: isDropOver } = useDroppable({
    id: 'drop-zone:' + cat.id,
    data: { type: 'drop-zone', cat },
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const [collapsed, setCollapsed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [eName, setEName] = useState(cat.name);
  const [eEmoji, setEEmoji] = useState(resolveCategoryIcon(cat.emoji).key);
  const prodIds = prods.map(p => 'prod:' + p.id);

  return (
    <div ref={setNodeRef} style={style}
      className={'rounded-xl border overflow-hidden transition-all duration-200 ' + (
        isOverlay ? 'shadow-2xl border-[var(--admin-primary)] opacity-95' :
        isDragging ? 'opacity-40 border-dashed border-[var(--admin-primary)]' :
        'border-[var(--admin-border)] bg-[var(--admin-card)]'
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-3 bg-[var(--admin-bg)] border-b border-[var(--admin-border)]">
        {/* Cat drag handle */}
        <div {...attributes} {...listeners}
          className="cursor-grab active:cursor-grabbing text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] transition-colors flex-shrink-0 touch-none p-1.5 -m-1"
          title="اسحب لإعادة ترتيب القسم"
        >
          <GripVertical className="w-5 h-5" />
        </div>

        {editing ? (
          <div className="flex flex-col gap-2 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <input value={eName} onChange={e => setEName(e.target.value)} placeholder="اسم القسم"
                className="flex-1 min-w-0 px-2.5 py-1.5 bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-lg text-sm text-[var(--admin-text)] focus:outline-none focus:border-[var(--admin-primary)]" />
              <button onClick={() => { onRename(eName, eEmoji); setEditing(false); }}
                className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 flex-shrink-0 cursor-pointer"><Check className="w-4 h-4" /></button>
              <button onClick={() => setEditing(false)}
                className="p-1.5 rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-hover)] flex-shrink-0 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = eEmoji === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setEEmoji(opt.key)}
                    title={opt.label}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--admin-primary)] bg-[var(--admin-primary)]/20 scale-105'
                        : 'border-[var(--admin-border)] bg-[var(--admin-card)] hover:border-[var(--admin-primary)]/50'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${opt.colorClass}`} />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            <CategoryIcon value={cat.emoji} sizeClass="w-4 h-4" withBadge />
            <span className="font-semibold text-[var(--admin-text)] flex-1 min-w-0 truncate">{cat.name}</span>
            <code className="text-[10px] font-mono text-[var(--admin-text-muted)] hidden sm:block flex-shrink-0">{cat.slug}</code>
            <span className="text-xs text-[var(--admin-text-muted)] bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-full px-2 py-0.5 flex-shrink-0">
              {prods.length}
            </span>
            {prods.length > 0 && onToggleSelectAll && selectedProdIds && (
              <button
                type="button"
                onClick={() => onToggleSelectAll(prods.map(p => p.id))}
                className="text-[11px] px-2 py-1 rounded border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] hover:border-[var(--admin-primary)] transition-colors flex-shrink-0 cursor-pointer"
                title="تحديد أو إلغاء تحديد كل منتجات هذا القسم"
              >
                {prods.every(p => selectedProdIds.has(p.id)) ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
              </button>
            )}
            {onMoveUp && onMoveDown && (
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={onMoveUp}
                  disabled={isFirst}
                  title="تحريك القسم للأعلى"
                  className="p-1.5 rounded border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] hover:border-[var(--admin-primary)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onMoveDown}
                  disabled={isLast}
                  title="تحريك القسم للأسفل"
                  className="p-1.5 rounded border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] hover:border-[var(--admin-primary)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <button onClick={() => setEditing(true)} title="تعديل اسم القسم"
              className="p-1.5 rounded text-[var(--admin-text-muted)] hover:text-[var(--admin-primary)] hover:bg-[var(--admin-hover)] transition-colors flex-shrink-0">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button onClick={onDelete} title="حذف القسم"
              className="p-1.5 rounded text-[var(--admin-text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors flex-shrink-0">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setCollapsed(v => !v)} title={collapsed ? 'توسيع' : 'طي'}
              className="p-1.5 rounded text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)] transition-colors flex-shrink-0">
              {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </>
        )}
      </div>

      {/* Products droppable area */}
      {!collapsed && (
        <div
          ref={setDropRef}
          id={'drop-zone-' + cat.id}
          className={`p-3 min-h-[100px] transition-colors rounded-b-xl ${isDropOver ? 'bg-emerald-500/10' : ''}`}
        >
          {prods.length === 0 ? (
            <div className={`border-2 border-dashed rounded-lg py-8 text-center text-xs transition-colors ${isDropOver ? 'border-emerald-400 text-emerald-400 bg-emerald-500/10' : 'border-[var(--admin-border)] text-[var(--admin-text-muted)]'}`}>
              <Package className="w-6 h-6 mx-auto mb-2 opacity-30" />
              <p className="font-medium">القسم فارغ</p>
              <p className="mt-0.5 opacity-70">اسحب منتجاً وأفلته هنا</p>
            </div>
          ) : (
            <SortableContext items={prodIds} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2">
                {prods.map(p => (
                  <ProdCard
                    key={p.id}
                    prod={p}
                    onQuickMove={onQuickMove}
                    isSelected={selectedProdIds?.has(p.id)}
                    onToggleSelect={onToggleSelect}
                  />
                ))}
              </div>
            </SortableContext>
          )}
        </div>
      )}
    </div>
  );
}


// ── Store Banners Manager ──────────────────────────────────────────────────────
function StoreBannersManager() {
  const [banners, setBanners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newUrl, setNewUrl] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'storeBanners'), snap => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      setBanners(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const [uploading, setUploading] = useState(false);

  const handleAdd = async (e: any) => {
    e.preventDefault();
    if (!newUrl.trim()) {
      alert('يرجى وضع رابط الصورة أولاً!');
      return;
    }
    try {
      await addDoc(collection(db, 'storeBanners'), {
        imageUrl: newUrl,
        link: '/',
        sortOrder: banners.length,
        createdAt: Date.now()
      });
      setNewUrl('');
    } catch (e) {
      console.error(e);
      alert('حدث خطأ أثناء الإضافة');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      // 1. Upload original full-quality image (up to 4K) directly via upload-image API
      let uploadedUrl = '';
      try {
        const fd = new FormData();
        fd.append('image', file);
        const res = await fetch('/api/admin/upload-image', {
          method: 'POST',
          body: fd,
        });
        const data = await res.json();
        if (data.success && data.url) {
          uploadedUrl = data.url;
        }
      } catch {}

      if (uploadedUrl) {
        await addDoc(collection(db, 'storeBanners'), {
          imageUrl: uploadedUrl,
          link: '/',
          sortOrder: banners.length,
          createdAt: Date.now()
        });
        setUploading(false);
        return;
      }

      // 2. Fallback: raw original file data URL (no canvas resize/compression)
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const base64 = event.target?.result as string;
          if (!base64) return;
          await addDoc(collection(db, 'storeBanners'), {
            imageUrl: base64,
            link: '/',
            sortOrder: banners.length,
            createdAt: Date.now()
          });
        } catch (err) {
          console.error(err);
          alert('حدث خطأ أثناء رفع الصورة (تأكد من وجود رابط مباشر أو مفتاح الرفع)');
        } finally {
          setUploading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذا الغلاف؟')) {
      await deleteDoc(doc(db, 'storeBanners', id));
    }
  };

  return (
    <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-6 space-y-4 mb-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[var(--admin-text)]">صور غلاف المتجر المتحركة (Banners)</h2>
        <label className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-[var(--admin-primary)] text-white font-semibold text-sm rounded-lg hover:opacity-90 transition">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          <span>{uploading ? 'جاري الرفع...' : 'رفع صورة من الحاسوب'}</span>
          <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
        </label>
      </div>
      <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
        ارفع الصورة من حاسوبك، أو ضع الرابط المباشر للصورة هنا (إذا كانت مرفوعة مسبقاً). ستظهر في الصفحة الرئيسية بشكل متحرك.
      </p>
      <form onSubmit={handleAdd} className="flex gap-2">
        <input 
          value={newUrl}
          onChange={e => setNewUrl(e.target.value)}
          placeholder="رابط الصورة المباشر (اختياري)"
          className="flex-1 px-3 py-2 bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-lg text-sm focus:border-[var(--admin-primary)] focus:outline-none text-[var(--admin-text)]"
        />
        <button type="submit" className="px-4 py-2 bg-[var(--admin-border)] text-[var(--admin-text)] font-semibold text-sm rounded-lg hover:bg-[var(--admin-hover)] transition shrink-0 whitespace-nowrap">إضافة من رابط</button>
      </form>
      {loading ? (
        <p className="text-sm text-[var(--admin-text-muted)]">جاري التحميل...</p>
      ) : banners.length === 0 ? (
        <div className="p-4 border-2 border-dashed border-[var(--admin-border)] rounded-xl text-center">
          <p className="text-sm text-[var(--admin-text-muted)]">لا يوجد صور غلاف، المتجر سيعرض التصميم الافتراضي (بدون سلايدر).</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {banners.map(b => {
            const currentScale = typeof b.scale === 'number' ? b.scale : 100;
            return (
              <div key={b.id} className="border border-[var(--admin-border)] rounded-xl overflow-hidden bg-[var(--admin-bg)] flex flex-col">
                <div className="relative group aspect-[21/9] overflow-hidden flex items-center justify-center">
                  <img
                    src={b.imageUrl}
                    alt="Banner"
                    className="w-full h-full object-contain transition-transform duration-200"
                    style={{ transform: `scale(${currentScale / 100})` }}
                  />
                  <button 
                    onClick={() => handleDelete(b.id)}
                    className="absolute top-2 left-2 p-1.5 bg-red-500 text-white rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="px-3 py-2 border-t border-[var(--admin-border)] bg-[var(--admin-card)] flex items-center gap-2.5">
                  <span className="text-[11px] font-bold text-[var(--admin-text-muted)] shrink-0">الحجم:</span>
                  <input
                    type="range"
                    min={60}
                    max={220}
                    step={5}
                    value={currentScale}
                    onChange={async (e) => {
                      const val = Number(e.target.value);
                      setBanners(prev => prev.map(item => item.id === b.id ? { ...item, scale: val } : item));
                      await updateDoc(doc(db, 'storeBanners', b.id), { scale: val });
                    }}
                    className="flex-1 accent-emerald-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      setBanners(prev => prev.map(item => item.id === b.id ? { ...item, scale: 100 } : item));
                      await updateDoc(doc(db, 'storeBanners', b.id), { scale: 100 });
                    }}
                    className="text-[11px] font-black text-emerald-500 tabular-nums px-1.5 py-0.5 rounded bg-emerald-500/10 cursor-pointer"
                    title="إرجاع الحجم الافتراضي (100%)"
                  >
                    {currentScale}%
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function CategoriesPage() {
  const [cats, setCats] = useState<StoreCategory[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeData, setActiveData] = useState<any>(null);

  // Add category modal
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newEmoji, setNewEmoji] = useState('package');
  const [adding, setAdding] = useState(false);

  // Quick move product modal
  const [movingProd, setMovingProd] = useState<Prod | null>(null);

  // Multi-select products for bulk drag/move
  const [selectedProdIds, setSelectedProdIds] = useState<Set<string>>(new Set());
  const toggleProdSelect = (id: string) => {
    setSelectedProdIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleSelectAllInList = (ids: string[]) => {
    setSelectedProdIds(prev => {
      const next = new Set(prev);
      const allSelected = ids.length > 0 && ids.every(id => next.has(id));
      if (allSelected) ids.forEach(id => next.delete(id));
      else ids.forEach(id => next.add(id));
      return next;
    });
  };
  const handleBulkMoveToCat = async (targetCat: StoreCategory) => {
    if (selectedProdIds.size === 0) return;
    const ids = Array.from(selectedProdIds);
    setSaving(true);
    try {
      const baseOrder = prodsByCat[targetCat.id]?.length ?? 0;
      const batch = writeBatch(db);
      ids.forEach((id, i) => {
        batch.update(doc(db, 'products', id), {
          type: targetCat.slug,
          category: targetCat.name,
          sortOrder: baseOrder + i,
        });
      });
      await batch.commit();
      setSelectedProdIds(new Set());
      notify(`تم نقل ${ids.length} منتجات إلى قسم ${targetCat.name}`);
      await logAdminActivity({
        category: 'categories',
        actionType: 'reorder',
        title: `نقل جماعي (${ids.length}) لقسم: ${targetCat.name}`,
        description: `تم نقل ${ids.length} منتجات إلى قسم "${targetCat.name}"`,
        metadata: { count: ids.length, toCategory: targetCat.name }
      });
    } catch (e: any) { notify('فشل: ' + e?.message, 'error'); }
    finally { setSaving(false); }
  };

  const EMOJI_PRESETS = ['📦','🎮','🔑','📱','💻','🎵','📺','🎓','📚','🎁','⭐','🛡️','⚡','🔥','🎨','🏆','🌐','🎯'];

  // Realtime subscriptions
  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'storeCategories'), snap => {
      const list: StoreCategory[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as StoreCategory));
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      setCats(list);
      setLoading(false);
    });
    const u2 = onSnapshot(collection(db, 'products'), snap => {
      const list: Prod[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Prod));
      list.sort((a, b) => (a.sortOrder ?? 999999) - (b.sortOrder ?? 999999));
      setProds(list);
    });
    return () => { u1(); u2(); };
  }, []);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3000);
  };

  const slugify = (t: string) => t.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^\w\u0600-\u06FF]/g, '');

  // Group products by category slug
  const prodsByCat = useMemo(() => {
    const grouped: Record<string, Prod[]> = {};
    const assigned = new Set<string>();
    for (const cat of cats) {
      const slugLower = (cat.slug || '').trim().toLowerCase();
      const nameLower = (cat.name || '').trim().toLowerCase();
      grouped[cat.id] = prods.filter(p => {
        const pType = (p.type || '').trim().toLowerCase();
        const pCat = (p.category || '').trim().toLowerCase();
        const match =
          (slugLower !== '' && (pType === slugLower || pCat === slugLower)) ||
          (nameLower !== '' && pCat === nameLower);
        if (match) assigned.add(p.id);
        return match;
      });
    }
    grouped['__uncategorized__'] = prods.filter(p => !assigned.has(p.id));
    return grouped;
  }, [cats, prods]);

  // DnD sensors (MouseSensor for desktop mouse, TouchSensor for touch screens)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } })
  );

  const handleQuickMove = async (targetCat: StoreCategory) => {
    if (!movingProd) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'products', movingProd.id), {
        type: targetCat.slug,
        category: targetCat.name,
        sortOrder: (prodsByCat[targetCat.id] || []).length,
      });
      notify(`تم نقل "${movingProd.name}" إلى قسم ${targetCat.name}`);
      await logAdminActivity({
        category: 'categories',
        actionType: 'reorder',
        title: `نقل سريع لمنتج: ${targetCat.name}`,
        description: `تم نقل المنتج "${movingProd.name}" إلى قسم "${targetCat.name}"`,
        targetId: movingProd.id,
        targetName: movingProd.name,
      });
      setMovingProd(null);
    } catch (e: any) {
      notify('فشل النقل: ' + (e?.message || 'خطأ'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const catIds = cats.map(c => 'cat:' + c.id);

  const handleDragStart = (event: any) => {
    setActiveId(event.active.id as string);
    setActiveData(event.active.data.current);
  };

  const handleDragEnd = async (event: any) => {
    const { active, over } = event;
    setActiveId(null);
    setActiveData(null);
    if (!over || active.id === over.id) return;

    const activeType = active.data.current?.type;
    const overType = over.data.current?.type;
    const activeRaw = (active.id as string).replace(/^(cat:|prod:|drop-zone:)/, '');
    const overRaw = (over.id as string).replace(/^(cat:|prod:|drop-zone:)/, '');

    // ── Reorder categories ────────────────────────────────────────────────
    if (activeType === 'category') {
      const oldIdx = cats.findIndex(c => c.id === activeRaw);
      const newIdx = cats.findIndex(c => c.id === overRaw);
      if (oldIdx < 0 || newIdx < 0 || oldIdx === newIdx) return;
      const reordered = arrayMove([...cats], oldIdx, newIdx).map((c, i) => ({ ...c, sortOrder: i }));
      setCats(reordered);
      setSaving(true);
      try {
        const batch = writeBatch(db);
        reordered.forEach(c => batch.update(doc(db, 'storeCategories', c.id), { sortOrder: c.sortOrder }));
        await batch.commit();
        notify('تم حفظ ترتيب الأقسام');
        await logAdminActivity({
          category: 'categories',
          actionType: 'reorder',
          title: 'إعادة ترتيب الأقسام',
          description: `تم حفظ ترتيب جديد لـ (${reordered.length}) أقسام في المتجر`,
          metadata: { count: reordered.length }
        });
      } catch (e: any) { notify('فشل حفظ الترتيب: ' + e?.message, 'error'); }
      finally { setSaving(false); }
      return;
    }

    // ── Move / reorder product ────────────────────────────────────────────
    if (activeType === 'product') {
      const activeProd = active.data.current?.prod as Prod;

      // Find which category the active product is in
      let fromCatId: string | null = null;
      let toCatId: string | null = null;

      for (const cat of cats) {
        if (prodsByCat[cat.id]?.some(p => p.id === activeProd.id)) fromCatId = cat.id;
      }
      if (!fromCatId) fromCatId = '__uncategorized__';

      // Find target container
      if (overType === 'category' || overType === 'drop-zone') {
        // Dropped on a category header or empty category drop-zone
        toCatId = over.data.current?.cat?.id || overRaw;
      } else if (overType === 'product') {
        // Dropped on another product - find which container it's in
        const overProd = over.data.current?.prod as Prod;
        for (const cat of cats) {
          if (prodsByCat[cat.id]?.some(p => p.id === overProd.id)) { toCatId = cat.id; break; }
        }
        if (!toCatId) toCatId = '__uncategorized__';
      } else {
        toCatId = fromCatId; // same container
      }

      const targetCat = cats.find(c => c.id === toCatId);
      const isBulkDrag = selectedProdIds.size > 0 && selectedProdIds.has(activeProd.id);
      const movingIds = isBulkDrag ? Array.from(selectedProdIds) : [activeProd.id];

      setSaving(true);
      try {
        if (targetCat && (toCatId !== fromCatId || movingIds.length > 1)) {
          // Moving one or multiple selected products to target category
          const baseOrder = prodsByCat[toCatId || '__uncategorized__']?.length ?? 0;
          if (movingIds.length > 1) {
            const batch = writeBatch(db);
            movingIds.forEach((id, i) => {
              batch.update(doc(db, 'products', id), {
                type: targetCat.slug,
                category: targetCat.name,
                sortOrder: baseOrder + i,
              });
            });
            await batch.commit();
            setSelectedProdIds(new Set());
            notify(`تم نقل ${movingIds.length} منتجات إلى قسم ${targetCat.name}`);
            await logAdminActivity({
              category: 'categories',
              actionType: 'reorder',
              title: `نقل جماعي (${movingIds.length}) لقسم: ${targetCat.name}`,
              description: `تم سحب ونقل ${movingIds.length} منتجات إلى قسم "${targetCat.name}"`,
              metadata: { count: movingIds.length, toCategory: targetCat.name }
            });
          } else {
            const updates: Record<string, any> = {
              sortOrder: baseOrder,
              type: targetCat.slug,
              category: targetCat.name,
            };
            if (activeProd.id) await updateDoc(doc(db, 'products', activeProd.id), updates);
            notify('تم نقل "' + activeProd.name + '" إلى قسم ' + targetCat.name);
            await logAdminActivity({
              category: 'categories',
              actionType: 'reorder',
              title: `نقل منتج لقسم: ${targetCat.name}`,
              description: `تم نقل المنتج "${activeProd.name}" إلى قسم "${targetCat.name}"`,
              targetId: activeProd.id,
              targetName: activeProd.name,
              metadata: { toCategory: targetCat.name }
            });
          }
        } else {
          // Reorder within same category - get new position
          const sameCatProds = [...(prodsByCat[fromCatId] || [])];
          const fromIdx = sameCatProds.findIndex(p => p.id === activeProd.id);
          const overProd = over.data.current?.prod as Prod | undefined;
          const toIdx = overProd ? sameCatProds.findIndex(p => p.id === overProd.id) : sameCatProds.length - 1;
          if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
            const reordered = arrayMove(sameCatProds, fromIdx, toIdx);
            const batch = writeBatch(db);
            reordered.forEach((p, i) => { if (p.id) batch.update(doc(db, 'products', p.id), { sortOrder: i }); });
            await batch.commit();
            notify('تم حفظ ترتيب المنتجات');
            await logAdminActivity({
              category: 'categories',
              actionType: 'reorder',
              title: `إعادة ترتيب منتجات داخل قسم`,
              description: `تم حفظ ترتيب جديد للمنتجات داخل قسم "${targetCat?.name || 'عام'}"`,
              metadata: { categoryName: targetCat?.name, count: reordered.length }
            });
            return;
          }
          return;
        }
      } catch (e: any) { notify('فشل: ' + e?.message, 'error'); }
      finally { setSaving(false); }
    }
  };

  // Add category
  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      const rawSlug = newSlug.trim() || slugify(newName);
      const slug = rawSlug || `cat-${Date.now().toString(36)}`;
      const catEmoji = newEmoji.trim() || 'package';
      const docRef = await addDoc(collection(db, 'storeCategories'), {
        name: newName.trim(), slug, emoji: catEmoji,
        sortOrder: cats.length, createdAt: Date.now(),
      });
      setNewName(''); setNewSlug(''); setNewEmoji('package');
      setShowAdd(false);
      notify('تم إضافة القسم "' + newName.trim() + '"');
      await logAdminActivity({
        category: 'categories',
        actionType: 'create',
        title: `إضافة قسم جديد: ${newName.trim()}`,
        description: `تم إنشاء قسم جديد باسم "${newName.trim()}" برمز ${catEmoji} ومعرف (${slug})`,
        targetId: docRef.id,
        targetName: newName.trim(),
        metadata: { slug, emoji: catEmoji }
      });
    } catch (e: any) { notify('فشل الإضافة: ' + e?.message, 'error'); }
    finally { setAdding(false); }
  };

  // Delete category
  const handleDeleteCat = async (cat: StoreCategory) => {
    if (!confirm('حذف قسم "' + cat.name + '"? المنتجات لن تُحذف لكنها ستصبح بدون قسم.')) return;
    try {
      await deleteDoc(doc(db, 'storeCategories', cat.id));
      notify('تم حذف القسم');
      await logAdminActivity({
        category: 'categories',
        actionType: 'delete',
        title: `حذف قسم: ${cat.name}`,
        description: `تم حذف القسم "${cat.name}" من المتجر`,
        targetId: cat.id,
        targetName: cat.name,
      });
    } catch (e: any) { notify('فشل الحذف: ' + e?.message, 'error'); }
  };

  // Rename category
  const handleRename = async (cat: StoreCategory, name: string, emoji: string) => {
    try {
      await updateDoc(doc(db, 'storeCategories', cat.id), { name: name.trim(), emoji: emoji.trim() || '📦' });
      notify('تم حفظ التعديلات');
      await logAdminActivity({
        category: 'categories',
        actionType: 'update',
        title: `تعديل قسم: ${name.trim()}`,
        description: `تم تعديل القسم "${cat.name}" إلى "${name.trim()}" بالرمز ${emoji.trim() || '📦'}`,
        targetId: cat.id,
        targetName: name.trim(),
        diff: {
          before: { name: cat.name, emoji: cat.emoji },
          after: { name: name.trim(), emoji: emoji.trim() }
        }
      });
    } catch (e: any) { notify('فشل: ' + e?.message, 'error'); }
  };

  // Seed defaults
  const seedDefaults = async () => {
    const defaults = [
      { name: 'منتجات رقمية', slug: 'digital', emoji: '💻', sortOrder: 0 },
      { name: 'اشتراكات', slug: 'subscription', emoji: '🔑', sortOrder: 1 },
      { name: 'شحن ألعاب', slug: 'games', emoji: '🎮', sortOrder: 2 },
    ];
    setSaving(true);
    try {
      const batch = writeBatch(db);
      defaults.forEach(d => {
        const ref = doc(collection(db, 'storeCategories'));
        batch.set(ref, { ...d, createdAt: Date.now() });
      });
      await batch.commit();
      notify('تم إضافة الأقسام الافتراضية بنجاح');
      await logAdminActivity({
        category: 'categories',
        actionType: 'create',
        title: 'إضافة الأقسام الافتراضية للمتجر',
        description: 'تم إنشاء الأقسام الافتراضية (منتجات رقمية، اشتراكات، شحن ألعاب)',
      });
    } catch (e: any) { notify('فشل: ' + e?.message, 'error'); }
    finally { setSaving(false); }
  };

  // Custom collision detection: prioritize pointerWithin (prod -> drop-zone -> cat) so empty categories catch drops reliably
  const customCollisionDetection: CollisionDetection = (args) => {
    const activeType = args.active.data.current?.type;
    if (activeType === 'category') {
      const catContainers = args.droppableContainers.filter(c => String(c.id).startsWith('cat:'));
      return closestCorners({ ...args, droppableContainers: catContainers });
    }
    const pointerHits = pointerWithin(args);
    if (pointerHits.length > 0) {
      const prodHit = pointerHits.find(h => String(h.id).startsWith('prod:'));
      if (prodHit) return [prodHit];
      const zoneHit = pointerHits.find(h => String(h.id).startsWith('drop-zone:'));
      if (zoneHit) return [zoneHit];
      const catHit = pointerHits.find(h => String(h.id).startsWith('cat:'));
      if (catHit) return [catHit];
      return pointerHits;
    }
    return rectIntersection(args);
  };

  // Active item for overlay
  const activeCat = activeData?.type === 'category' ? cats.find(c => c.id === (activeId || '').replace('cat:', '')) : null;
  const activeProd = activeData?.type === 'product' ? activeData.prod as Prod : null;

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── التحكم بنصوص وعبارات الواجهة الترحيبية ── */}
      <HeroPhrasesEditor />

      {/* ── أغلفة وسلايدر المتجر ── */}
      <StoreBannersManager />
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--admin-text)] flex items-center gap-2">
            الأقسام والواجهة & ترتيب المنتجات
            {saving && <span className="flex items-center gap-1 text-xs text-[var(--admin-text-muted)] font-normal"><Loader2 className="w-3 h-3 animate-spin" />يحفظ...</span>}
          </h1>
          <p className="text-sm text-[var(--admin-text-muted)] mt-0.5">
            اسحب الأقسام لإعادة ترتيبها • اسحب المنتجات لتغيير موضعها أو قسمها
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {cats.length === 0 && (
            <button onClick={seedDefaults} disabled={saving}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-amber-500/15 text-amber-500 border border-amber-500/30 font-medium text-sm hover:bg-amber-500/25 transition-colors disabled:opacity-50">
              <Zap className="w-4 h-4" />
              <span>إضافة الأقسام الافتراضية</span>
            </button>
          )}
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--admin-primary)] text-[var(--admin-bg)] font-semibold text-sm hover:opacity-90 transition-opacity">
            <Plus className="w-4 h-4" />
            <span>قسم جديد</span>
          </button>
        </div>
      </div>

      {/* Notification */}
      {feedback && (
        <div className={'flex items-center gap-2 p-3 rounded-md text-sm font-medium border ' +
          (feedback.type === 'success' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30' : 'bg-red-500/10 text-red-500 border-red-500/30')}>
          {feedback.type === 'success' ? <Check className="w-4 h-4 flex-shrink-0" /> : <X className="w-4 h-4 flex-shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ── Add Category Modal ── */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={e => e.target === e.currentTarget && setShowAdd(false)}>
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4" dir="rtl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--admin-text)]">إضافة قسم جديد</h2>
              <button onClick={() => setShowAdd(false)} className="p-1.5 rounded text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)]"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--admin-text-muted)] mb-2">الأيقونة</label>
                <div className="grid grid-cols-7 gap-2 mb-2">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = newEmoji === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setNewEmoji(opt.key)}
                        title={opt.label}
                        className={`h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--admin-primary)] bg-[var(--admin-primary)]/20 ring-1 ring-[var(--admin-primary)]/40 scale-105'
                            : 'border-[var(--admin-border)] bg-[var(--admin-bg)] hover:border-[var(--admin-primary)]/50'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${opt.colorClass}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--admin-text-muted)] mb-1.5">اسم القسم *</label>
                <input required value={newName} onChange={e => { setNewName(e.target.value); if (!newSlug) setNewSlug(slugify(e.target.value)); }}
                  placeholder="مثال: اشتراكات، برامج، بطاقات هدايا..."
                  className="w-full px-3 py-2 bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-lg text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-none focus:border-[var(--admin-primary)] transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--admin-text-muted)] mb-1.5">
                  مفتاح الفلتر <span className="font-normal opacity-70">(يُولَّد تلقائياً)</span>
                </label>
                <input value={newSlug} onChange={e => setNewSlug(e.target.value)} placeholder="مثال: subscription, games" dir="ltr"
                  className="w-full px-3 py-2 bg-[var(--admin-bg)] border border-[var(--admin-border)] rounded-lg text-sm font-mono text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-none focus:border-[var(--admin-primary)] transition-colors" />
                <p className="text-[10px] text-[var(--admin-text-muted)] mt-1">يجب أن يطابق قيمة type في المنتج (مثال: digital, subscription, games)</p>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setShowAdd(false)}
                  className="flex-1 py-2.5 rounded-lg border border-[var(--admin-border)] text-sm font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-hover)] transition-colors">إلغاء</button>
                <button type="submit" disabled={adding || !newName.trim()}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[var(--admin-primary)] text-[var(--admin-bg)] font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50">
                  {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>إضافة</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DnD Layout ── */}
      {loading ? (
        <div className="py-16 text-center text-[var(--admin-text-muted)]">
          <Loader2 className="w-7 h-7 animate-spin mx-auto mb-3" />
          <p>جاري التحميل...</p>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={customCollisionDetection}
          onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          
          {/* Categories sortable list */}
          <SortableContext items={catIds} strategy={verticalListSortingStrategy}>
            <div className="space-y-4">
              {cats.length === 0 ? (
                <div className="py-16 text-center border-2 border-dashed border-[var(--admin-border)] rounded-xl text-[var(--admin-text-muted)]">
                  <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="font-semibold text-[var(--admin-text)]">لا توجد أقسام بعد</p>
                  <p className="text-sm mt-1 mb-4">أضف أقسامك أو استخدم الأقسام الافتراضية</p>
                  <button onClick={seedDefaults} disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30 font-semibold text-sm hover:bg-amber-500/25 transition-colors">
                    <Zap className="w-4 h-4" />
                    <span>إضافة الأقسام الافتراضية (رقمية + اشتراكات + ألعاب)</span>
                  </button>
                </div>
              ) : (
                cats.map((cat, idx) => (
                  <CategorySection key={cat.id} cat={cat} prods={prodsByCat[cat.id] || []}
                    onDelete={() => handleDeleteCat(cat)}
                    onRename={(name, emoji) => handleRename(cat, name, emoji)}
                    onQuickMove={setMovingProd}
                    selectedProdIds={selectedProdIds}
                    onToggleSelect={toggleProdSelect}
                    onToggleSelectAll={toggleSelectAllInList}
                    isFirst={idx === 0}
                    isLast={idx === cats.length - 1}
                    onMoveUp={async () => {
                      if (idx === 0) return;
                      const reordered = arrayMove(cats, idx, idx - 1);
                      setCats(reordered);
                      setSaving(true);
                      try {
                        const batch = writeBatch(db);
                        reordered.forEach((c, i) => batch.update(doc(db, 'storeCategories', c.id), { sortOrder: i }));
                        await batch.commit();
                      } finally {
                        setSaving(false);
                      }
                    }}
                    onMoveDown={async () => {
                      if (idx === cats.length - 1) return;
                      const reordered = arrayMove(cats, idx, idx + 1);
                      setCats(reordered);
                      setSaving(true);
                      try {
                        const batch = writeBatch(db);
                        reordered.forEach((c, i) => batch.update(doc(db, 'storeCategories', c.id), { sortOrder: i }));
                        await batch.commit();
                      } finally {
                        setSaving(false);
                      }
                    }}
                  />
                ))
              )}
            </div>
          </SortableContext>

          {/* Uncategorized section (not draggable as a section, but products inside are) */}
          {cats.length > 0 && (prodsByCat['__uncategorized__'] || []).length > 0 && (
            <div className="rounded-xl border border-dashed border-[var(--admin-border)] overflow-hidden mt-4">
              <div className="flex items-center gap-3 px-4 py-3 bg-[var(--admin-hover)]">
                <span className="text-xl">📁</span>
                <span className="font-semibold text-[var(--admin-text-muted)]">بدون قسم</span>
                <span className="text-xs text-[var(--admin-text-muted)] bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-full px-2 py-0.5">
                  {(prodsByCat['__uncategorized__'] || []).length}
                </span>
                <span className="text-xs text-[var(--admin-text-muted)] mr-auto">اسحب منتجاً لأي قسم لتصنيفه</span>
              </div>
              <div className="p-3">
                <SortableContext items={(prodsByCat['__uncategorized__'] || []).map(p => 'prod:' + p.id)} strategy={rectSortingStrategy}>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2">
                    {(prodsByCat['__uncategorized__'] || []).map(p => (
                      <ProdCard
                        key={p.id}
                        prod={p}
                        onQuickMove={setMovingProd}
                        isSelected={selectedProdIds.has(p.id)}
                        onToggleSelect={toggleProdSelect}
                      />
                    ))}
                  </div>
                </SortableContext>
              </div>
            </div>
          )}

          {/* Drag Overlay (visual ghost while dragging) */}
          <DragOverlay dropAnimation={{ duration: 200, easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)' }}>
            {activeCat && (
              <CategorySection cat={activeCat} prods={prodsByCat[activeCat.id] || []}
                onDelete={() => {}} onRename={() => {}} isOverlay />
            )}
            {activeProd && (
              <ProdCard
                prod={activeProd}
                isOverlay
                selectedCount={selectedProdIds.has(activeProd.id) ? selectedProdIds.size : 1}
              />
            )}
          </DragOverlay>
        </DndContext>
      )}

      {/* Floating Bulk Selection Bar */}
      {selectedProdIds.size > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-2xl bg-[var(--admin-card)] border border-emerald-500/50 rounded-2xl shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500 text-white text-xs font-bold">
              {selectedProdIds.size}
            </span>
            <div className="text-xs">
              <p className="font-bold text-[var(--admin-text)]">منتجات محددة</p>
              <p className="text-[var(--admin-text-muted)]">اسحب أي منتج محدد لإفلات الكل، أو انقلها مباشرة:</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              defaultValue=""
              disabled={saving}
              onChange={(e) => {
                const target = cats.find(c => c.id === e.target.value);
                if (target) handleBulkMoveToCat(target);
                e.target.value = '';
              }}
              className="px-3 py-1.5 rounded-lg bg-[var(--admin-bg)] border border-[var(--admin-border)] text-xs text-[var(--admin-text)] focus:outline-none focus:border-[var(--admin-primary)] cursor-pointer"
            >
              <option value="" disabled>نقل الكل إلى قسم...</option>
              {cats.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSelectedProdIds(new Set())}
              className="px-3 py-1.5 rounded-lg border border-[var(--admin-border)] text-xs text-[var(--admin-text-muted)] hover:text-red-400 hover:border-red-400/40 transition-colors cursor-pointer"
            >
              إلغاء التحديد
            </button>
          </div>
        </div>
      )}

      {/* Quick Move Product Modal (Mobile Friendly) */}
      {movingProd && (
        <div 
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={(e) => e.target === e.currentTarget && setMovingProd(null)}
        >
          <div className="bg-[var(--admin-card)] border border-[var(--admin-border)] rounded-t-2xl sm:rounded-2xl p-5 w-full max-w-md shadow-2xl space-y-4 max-h-[80vh] flex flex-col" dir="rtl">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                  <FolderInput className="w-4 h-4 text-[var(--admin-primary)]" />
                  <span>نقل المنتج إلى قسم آخر</span>
                </h3>
                <p className="text-xs text-[var(--admin-text-muted)] mt-0.5 truncate max-w-[280px]">
                  {movingProd.name}
                </p>
              </div>
              <button 
                onClick={() => setMovingProd(null)}
                className="p-1.5 rounded-lg text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 overflow-y-auto flex-1 no-scrollbar py-1">
              <p className="text-[11px] text-[var(--admin-text-muted)] mb-2 font-medium">اختر القسم المستهدف:</p>
              {cats.map(c => {
                const isCurrent = movingProd.type === c.slug || movingProd.category === c.name;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleQuickMove(c)}
                    disabled={isCurrent || saving}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-right ${
                      isCurrent 
                        ? 'bg-[var(--admin-hover)] border-[var(--admin-primary)]/40 opacity-60 cursor-default'
                        : 'bg-[var(--admin-bg)] border-[var(--admin-border)] hover:border-[var(--admin-primary)] hover:bg-[var(--admin-hover)] active:scale-[0.99]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <CategoryIcon value={c.emoji} sizeClass="w-4 h-4" />
                      <span className="text-sm font-semibold text-[var(--admin-text)]">{c.name}</span>
                    </div>
                    {isCurrent ? (
                      <span className="text-xs text-[var(--admin-primary)] font-bold">القسم الحالي</span>
                    ) : (
                      <span className="text-xs text-[var(--admin-text-muted)]">{(prodsByCat[c.id] || []).length} منتج</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--admin-border)]">
              <button
                type="button"
                onClick={() => setMovingProd(null)}
                className="w-full py-2.5 rounded-xl border border-[var(--admin-border)] text-sm font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-hover)] transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info bar */}
      <div className="flex items-center gap-4 text-xs text-[var(--admin-text-muted)] pt-2 border-t border-[var(--admin-border)]">
        <span>🔷 إجمالي الأقسام: <strong className="text-[var(--admin-text)]">{cats.length}</strong></span>
        <span>📦 إجمالي المنتجات: <strong className="text-[var(--admin-text)]">{prods.length}</strong></span>
        <span>📁 بدون قسم: <strong className="text-[var(--admin-text)]">{(prodsByCat['__uncategorized__'] || []).length}</strong></span>
      </div>
    </div>
  );
}
