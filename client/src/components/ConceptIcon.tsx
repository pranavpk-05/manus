import {
  Activity, Angry, Apple, ArrowDown, ArrowLeft, ArrowRight, Ban, Bath, BatteryLow, BedDouble, Bird, BookOpen, Brain, Briefcase, Brush, Bus,
  Calendar, Car, Carrot, Cat, ChefHat, Check, CheckCheck, Circle, Clock, Cloud, CloudRain, CloudSun, Coffee, DoorClosed, DoorOpen, Dog, Droplet,
  Droplets, Ear, Eye, Fan, Flame, Flower2, Footprints, Frown, Gamepad2, Gift, GlassWater, Glasses, GraduationCap, Hand, HandHeart, HardHat, Hash,
  Heart, HeartHandshake, HelpCircle, Hourglass, House, Key, Layers, Leaf, Lightbulb, LifeBuoy, MapPin, Maximize, MessageCircle, Minimize, Minus, Moon, Music, Notebook,
  Palette, PenLine, Pencil, Phone, PhoneCall, Pill, Plus, RotateCcw, RotateCw, School, Scissors, Shapes, Shirt, ShoppingBag, Smile, Snowflake,
  Sparkles, Star, Stethoscope, Store, Sun, Table, ThumbsDown, ThumbsUp, TrainFront, TreePine, Trash2, Turtle, Tv, Umbrella, User, Users, Utensils,
  UtensilsCrossed, Wallet, X, Zap, type LucideIcon,
} from "lucide-react";
import type { Concept } from "../lib/types";

const ICONS: Record<string, LucideIcon> = {
  yes: Check, no: X, stop: Hand, help: LifeBuoy, more: Plus, less: Minus, again: RotateCcw,
  question: HelpCircle, unknown: HelpCircle, understand: Ear, me: User, you: Users, want: Heart,
  need: HandHeart, like: ThumbsUp, dislike: ThumbsDown, go: ArrowRight, come: ArrowDown, give: Gift,
  take: Hand, see: Eye, know: Lightbulb, think: Brain, where: MapPin, when: Calendar, why: HelpCircle,
  what: HelpCircle, please: HandHeart, thanks: HeartHandshake, wait: Hourglass, finished: CheckCheck, look: Eye,
  listen: Ear, feel: Smile, love: Heart, not: Ban, water: Droplet, cup: Coffee, food: Utensils, fruit: Apple,
  vegetable: Carrot, plate: Circle, spoon: UtensilsCrossed, book: BookOpen, pencil: Pencil, notebook: Notebook,
  bag: ShoppingBag, phone: Phone, umbrella: Umbrella, shirt: Shirt, shoe: Footprints, toothbrush: Brush,
  soap: Droplets, towel: Layers, bed: BedDouble, chair: BedDouble, table: Table, door: DoorOpen, key: Key,
  clock: Clock, light: Lightbulb, fan: Fan, car: Car, bus: Bus, train: TrainFront, tree: TreePine, flower: Flower2,
  sun: Sun, cloud: Cloud, rain: CloudRain, home: House, school: School, hospital: Stethoscope, shop: Store,
  person: User, family: Users, friend: Users, doctor: Stethoscope, heart: Heart, happy: Smile, sad: Frown,
  angry: Angry, calm: Leaf, tired: BatteryLow, pain: Activity, hand: Hand, head: Brain, stomach: Circle, eye: Eye, ear: Ear,
  tooth: Smile, music: Music, tv: Tv, game: Gamepad2, ball: Circle, dog: Dog, cat: Cat, bird: Bird, toilet: Bath,
  wash: Droplets, sleep: Moon, eat: Utensils, drink: GlassWater, walk: Footprints, run: Footprints, sit: BedDouble,
  stand: User, read: BookOpen, write: PenLine, learn: GraduationCap, star: Star, numbers: Hash, colors: Palette,
  shapes: Shapes, idea: Lightbulb, work: Briefcase, money: Wallet, weather: CloudSun, outside: Sun, inside: House,
  hot: Flame, cold: Snowflake, big: Maximize, small: Minimize, fast: Zap, slow: Turtle, clean: Sparkles, dirty: Trash2,
  open: DoorOpen, close: DoorClosed, turn: RotateCw, push: ArrowRight, pull: ArrowLeft, watch: Eye, cut: Scissors,
  cook: ChefHat, medicine: Pill, call: PhoneCall, message: MessageCircle, bathroom: Bath, socks: Footprints,
  hat: HardHat, glasses: Glasses,
};

export function iconFor(key: string | undefined): LucideIcon {
  if (key && ICONS[key]) return ICONS[key];
  return Sparkles;
}

interface ConceptIconProps {
  concept?: Concept;
  icon?: string;
  photo?: string;
  className?: string;
  strokeWidth?: number;
}

/** Draws a saved photograph when one exists, otherwise the concept pictogram. */
export function ConceptIcon({ concept, icon, photo, className = "h-10 w-10", strokeWidth = 1.7 }: ConceptIconProps) {
  const image = photo ?? concept?.photo;
  if (image) {
    return <img src={image} alt="" className={`${className} rounded-lg object-cover`} draggable={false} />;
  }
  const Icon = iconFor(icon ?? concept?.icon);
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
