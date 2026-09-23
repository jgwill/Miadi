"use client";

/**
 * One turn spoken in a ceremony: its place in the order, who spoke, what was
 * said, and who witnessed it, with the "I witness this" action when the
 * reader may give it. Shared by the ceremony room and any list of turns.
 */

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WhenLabel } from "./ceremony-parts";

export interface TurnRecord {
  id: string;
  title: string;
  prose?: string;
  description: string;
  timestamp: string;
  speaker?: string;
  speaker_name?: string;
  witnesses?: string[];
  witness_names: string[];
}

export interface TurnCardProps {
  turn: TurnRecord;
  /** Its place in the circle, from 1. */
  index?: number;
  /** Given when the reader may witness this turn now; the card shows the button. */
  onWitness?: () => void;
}

export function TurnCard({ turn: t, index, onWitness }: TurnCardProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">
            {index !== undefined && `${index}. `}🪶 {t.speaker_name ?? t.title}
          </CardTitle>
          <span className="text-xs text-muted-foreground"><WhenLabel iso={t.timestamp} /></span>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{t.prose ?? t.description}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{t.witness_names.length === 0 ? "no witness yet" : `👁 witnessed by ${t.witness_names.join(", ")}`}</span>
          {onWitness && <Button size="sm" variant="outline" onClick={onWitness}>I witness this</Button>}
        </div>
      </CardContent>
    </Card>
  );
}
