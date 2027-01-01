import React from 'react';
import { Armchair, Users, Check } from 'lucide-react';
import Modal from './ui/Modal';
import Button from './ui/Button';

export default function TablesFloorModal({
  isOpen,
  onClose,
  tables = [],
  selectedTableNumber,
  onSelectTable,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tables & Floor Plan"
      subtitle="Select a table for dine-in service"
      maxWidth="max-w-2xl"
      footer={
        <Button variant="secondary" size="md" onClick={onClose} className="w-full">
          Done
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Status Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold text-pos-muted pb-2 border-b border-pos-border">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-theme-success" />
            <span>Available</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-theme-warning" />
            <span>Occupied</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-theme-info" />
            <span>Reserved</span>
          </div>
        </div>

        {/* Tables Visual Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[60vh] overflow-y-auto pos-scrollbar p-1">
          {tables.map((table) => {
            const num = String(table.tableNumber);
            const isSelected = String(selectedTableNumber) === num;
            const status = (table.status || 'AVAILABLE').toUpperCase();
            const isOccupied = status === 'OCCUPIED';
            const isReserved = status === 'RESERVED';

            return (
              <button
                key={table._id || num}
                type="button"
                onClick={() => {
                  onSelectTable(num);
                  onClose();
                }}
                className={`p-4 rounded-2xl border text-center transition-all touch-press flex flex-col items-center justify-between min-h-[110px] ${
                  isSelected
                    ? 'bg-theme-primary-subtle border-theme-primary shadow-md ring-2 ring-theme-primary'
                    : isOccupied
                    ? 'bg-theme-warning-bg border-theme-warning-border text-theme-warning-text'
                    : isReserved
                    ? 'bg-theme-info-bg border-theme-info-border text-theme-info-text'
                    : 'bg-theme-card border-theme-border hover:border-theme-primary hover:bg-theme-surface-elevated'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isOccupied
                        ? 'bg-theme-warning'
                        : isReserved
                        ? 'bg-theme-info'
                        : 'bg-theme-success'
                    }`}
                  />
                  {isSelected && <Check size={14} className="text-theme-primary-text" />}
                </div>

                <div className="my-1">
                  <div className="font-display font-extrabold text-lg text-pos-text">
                    Table {table.tableNumber}
                  </div>
                  <div className="flex items-center justify-center gap-1 text-[11px] text-pos-muted font-medium mt-0.5">
                    <Users size={12} />
                    <span>{table.seats || 4} Seats</span>
                  </div>
                </div>

                <span
                  className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    isSelected
                      ? 'bg-theme-primary text-theme-primary-foreground'
                      : isOccupied
                      ? 'bg-theme-warning-bg border border-theme-warning-border text-theme-warning-text'
                      : isReserved
                      ? 'bg-theme-info-bg border border-theme-info-border text-theme-info-text'
                      : 'bg-theme-success-bg border border-theme-success-border text-theme-success-text'
                  }`}
                >
                  {isSelected ? 'Selected' : status}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
