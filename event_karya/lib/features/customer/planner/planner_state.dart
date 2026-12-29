import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/exceptions/api_exception.dart';
import '../../../core/providers.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/json.dart';
import '../../../data/models/common.dart';
import '../../../data/models/event_timing.dart';
import '../../../data/models/listing.dart';
import '../../../data/models/request.dart';
import '../../../data/requests/event_requests.dart';
import '../customer_providers.dart';

/// A supplier choice inside a planned service.
class PlanChoice {
  const PlanChoice({
    required this.listingId,
    required this.title,
    required this.business,
    required this.price,
    required this.unit,
  });

  PlanChoice.fromListing(ListingCard listing)
    : listingId = listing.id,
      title = listing.title,
      business = listing.businessName,
      price = listing.priceValue,
      unit = listing.priceUnit;

  PlanChoice.fromJson(JsonMap json)
    : listingId = json.integer('id'),
      title = json.text('title'),
      business = json.text('business'),
      price = json.number('price') ?? 0,
      unit = json.text('unit');

  final int listingId;
  final String title;
  final String business;
  final double price;
  final String unit;

  JsonMap toJson() => {
    'id': listingId,
    'title': title,
    'business': business,
    'price': price,
    'unit': unit,
  };
}

/// One service of the plan, with the suppliers to ask in order.
class PlanItem {
  const PlanItem({
    required this.key,
    required this.categoryId,
    required this.categoryName,
    this.choices = const [],
    this.quantity = 1,
    this.notes = '',
    this.savedId,
    this.savedFirstChoice,
  });

  PlanItem.fromJson(JsonMap json)
    : key = json.text('key'),
      categoryId = json.integer('category_id'),
      categoryName = json.text('category'),
      choices = json.list('choices', PlanChoice.fromJson),
      quantity = json.integer('quantity').clamp(1, Limits.maxQuantity),
      notes = json.text('notes'),
      savedId = json.integerOrNull('saved_id'),
      savedFirstChoice = json.integerOrNull('saved_first');

  final String key;
  final int categoryId;
  final String categoryName;

  /// First choice first. The backend asks them one at a time in this order.
  final List<PlanChoice> choices;
  final int quantity;
  final String notes;

  /// Set once this service exists in a draft on the server.
  final int? savedId;
  final int? savedFirstChoice;

  PlanChoice? get first => choices.firstOrNull;
  bool get isPerPlate => first?.unit == 'PER_PLATE';
  double get total => (first?.price ?? 0) * quantity;

  PlanItem copyWith({
    List<PlanChoice>? choices,
    int? quantity,
    String? notes,
    int? Function()? savedId,
    int? Function()? savedFirstChoice,
  }) => PlanItem(
    key: key,
    categoryId: categoryId,
    categoryName: categoryName,
    choices: choices ?? this.choices,
    quantity: quantity ?? this.quantity,
    notes: notes ?? this.notes,
    savedId: savedId == null ? this.savedId : savedId(),
    savedFirstChoice: savedFirstChoice == null
        ? this.savedFirstChoice
        : savedFirstChoice(),
  );

  RequestItemInput toInput() => RequestItemInput(
    categoryId: categoryId,
    listingIds: [for (final choice in choices) choice.listingId],
    quantity: quantity,
    notes: notes,
  );

  JsonMap toJson() => {
    'key': key,
    'category_id': categoryId,
    'category': categoryName,
    'choices': [for (final choice in choices) choice.toJson()],
    'quantity': quantity,
    'notes': notes,
    'saved_id': savedId,
    'saved_first': savedFirstChoice,
  };
}

/// The event being planned. It is kept on the device until it is sent, so
/// guests can plan before they sign in.
class EventPlan {
  const EventPlan({
    this.requestId,
    this.eventType,
    this.date,
    this.timing = const EventTiming(),
    this.city,
    this.venueType,
    this.venue = '',
    this.address = '',
    this.landmark = '',
    this.pincode = '',
    this.guests,
    this.budget = '',
    this.notes = '',
    this.items = const [],
  });

  factory EventPlan.fromJson(JsonMap json) {
    final (timing, notes) = EventTiming.fromNotes(json.text('notes'));
    return EventPlan(
      requestId: json.integerOrNull('request_id'),
      eventType: json.object('event_type', Named.fromJson),
      date: json.date('date'),
      timing: timing,
      city: json.object('city', City.fromJson),
      venueType: json.object('venue_type', Named.fromJson),
      venue: json.text('venue'),
      address: json.text('address'),
      landmark: json.text('landmark'),
      pincode: json.text('pincode'),
      guests: json.integerOrNull('guests'),
      budget: json.text('budget'),
      notes: notes,
      items: json.list('items', PlanItem.fromJson),
    );
  }

  /// Opens a draft that is stored on the server.
  factory EventPlan.fromRequest(RequestDetail request) {
    final (timing, notes) = EventTiming.fromNotes(request.notes);
    return EventPlan(
      requestId: request.id,
      eventType: request.eventType,
      date: request.eventDate,
      timing: timing,
      city: request.city,
      venueType: request.venueType,
      venue: request.venue,
      address: request.venueAddress,
      landmark: request.landmark,
      pincode: request.venuePincode,
      guests: request.guestCount,
      budget: (request.budget ?? '').replaceFirst(RegExp(r'\.0+$'), ''),
      notes: notes,
      items: [
        for (final item in request.items)
          PlanItem(
            key: 'saved${item.id}',
            categoryId: item.category.id,
            categoryName: item.category.name,
            quantity: item.quantity,
            notes: item.notes,
            savedId: item.id,
            savedFirstChoice: item.rankedListings.firstOrNull?.id,
            choices: [
              for (final listing in item.rankedListings)
                PlanChoice(
                  listingId: listing.id,
                  title: listing.title,
                  business:
                      item.preferences
                          .where((row) => row.listing.id == listing.id)
                          .firstOrNull
                          ?.businessName ??
                      '',
                  price: double.tryParse(listing.price) ?? 0,
                  unit: listing.priceUnit,
                ),
            ],
          ),
      ],
    );
  }

  /// The draft on the server this plan belongs to, if it was saved.
  final int? requestId;
  final Named? eventType;
  final DateTime? date;
  final EventTiming timing;
  final City? city;
  final Named? venueType;
  final String venue;
  final String address;
  final String landmark;
  final String pincode;
  final int? guests;
  final String budget;
  final String notes;
  final List<PlanItem> items;

  bool get isEmpty =>
      items.isEmpty && eventType == null && date == null && city == null;
  bool has(int listingId) => items.any(
    (item) => item.choices.any((choice) => choice.listingId == listingId),
  );
  double get total => items.fold(0, (sum, item) => sum + item.total);
  double? get budgetValue => double.tryParse(budget);

  /// Categories planned more than once: the total counts all of them.
  Set<String> get repeatedCategories {
    final seen = <int>{};
    return {
      for (final item in items)
        if (!seen.add(item.categoryId)) item.categoryName,
    };
  }

  EventPlan withItems(List<PlanItem> items) => copyWith(items: items);

  EventPlan copyWith({
    int? Function()? requestId,
    Named? eventType,
    DateTime? Function()? date,
    EventTiming? timing,
    City? Function()? city,
    Named? Function()? venueType,
    String? venue,
    String? address,
    String? landmark,
    String? pincode,
    int? Function()? guests,
    String? budget,
    String? notes,
    List<PlanItem>? items,
  }) => EventPlan(
    requestId: requestId == null ? this.requestId : requestId(),
    eventType: eventType ?? this.eventType,
    date: date == null ? this.date : date(),
    timing: timing ?? this.timing,
    city: city == null ? this.city : city(),
    venueType: venueType == null ? this.venueType : venueType(),
    venue: venue ?? this.venue,
    address: address ?? this.address,
    landmark: landmark ?? this.landmark,
    pincode: pincode ?? this.pincode,
    guests: guests == null ? this.guests : guests(),
    budget: budget ?? this.budget,
    notes: notes ?? this.notes,
    items: items ?? this.items,
  );

  EventDetailsRequest toRequest() => EventDetailsRequest(
    id: requestId,
    eventTypeId: eventType!.id,
    eventDate: date!,
    cityId: city!.id,
    venueTypeId: venueType?.id,
    venue: venue,
    venueAddress: address,
    landmark: landmark,
    venuePincode: pincode,
    guestCount: guests,
    budget: budget.isEmpty ? null : budget,
    notes: timing.toNotes(notes),
  );

  JsonMap toJson() => {
    'request_id': requestId,
    if (eventType != null)
      'event_type': {'id': eventType!.id, 'name': eventType!.name},
    if (date != null) 'date': apiDate(date!),
    if (city != null)
      'city': {
        'id': city!.id,
        'name': city!.name,
        'state_id': city!.stateId,
        'state': city!.state,
      },
    if (venueType != null)
      'venue_type': {'id': venueType!.id, 'name': venueType!.name},
    'venue': venue,
    'address': address,
    'landmark': landmark,
    'pincode': pincode,
    'guests': guests,
    'budget': budget,
    'notes': timing.toNotes(notes),
    'items': [for (final item in items) item.toJson()],
  };
}

final plannerProvider = NotifierProvider<PlannerController, EventPlan>(
  PlannerController.new,
);

class PlannerController extends Notifier<EventPlan> {
  @override
  EventPlan build() => EventPlan.fromJson(
    readSaved(ref.read(prefsProvider).getString(PrefKeys.draft)),
  );

  void _set(EventPlan plan) {
    state = plan;
    ref
        .read(prefsProvider)
        .setString(PrefKeys.draft, jsonEncode(plan.toJson()));
  }

  void clear() => _set(const EventPlan());
  void open(RequestDetail request) => _set(EventPlan.fromRequest(request));

  /// Per-plate services follow the guest count, as on the website.
  void setDetails(EventPlan plan) {
    final guests = plan.guests;
    _set(
      guests == null || guests == state.guests
          ? plan
          : plan.withItems([
              for (final item in plan.items)
                item.isPerPlate
                    ? item.copyWith(quantity: _plates(guests))
                    : item,
            ]),
    );
  }

  static int _plates(int guests) => guests.clamp(1, Limits.maxQuantity);

  int _startQuantity(PlanChoice choice) =>
      choice.unit == 'PER_PLATE' && state.guests != null
      ? _plates(state.guests!)
      : 1;

  void addService(ListingCard listing) {
    final choice = PlanChoice.fromListing(listing);
    _set(
      state.withItems([
        ...state.items,
        PlanItem(
          key: '${DateTime.now().microsecondsSinceEpoch}',
          categoryId: listing.category.id,
          categoryName: listing.category.name,
          choices: [choice],
          quantity: _startQuantity(choice),
        ),
      ]),
    );
  }

  void addChoice(String key, ListingCard listing) => updateItem(key, (item) {
    final choice = PlanChoice.fromListing(listing);
    return item.copyWith(
      choices: [...item.choices, choice],
      quantity: item.choices.isEmpty ? _startQuantity(choice) : null,
    );
  });

  void updateItem(String key, PlanItem Function(PlanItem item) change) => _set(
    state.withItems([
      for (final item in state.items) item.key == key ? change(item) : item,
    ]),
  );

  void removeItem(String key) =>
      _set(state.withItems([...state.items.where((item) => item.key != key)]));

  void removeChoice(String key, int listingId) {
    updateItem(
      key,
      (item) => item.copyWith(
        choices: [
          ...item.choices.where((choice) => choice.listingId != listingId),
        ],
      ),
    );
  }

  void moveChoice(String key, int from, int to) => updateItem(key, (item) {
    final choices = [...item.choices];
    choices.insert(to, choices.removeAt(from));
    return item.copyWith(choices: choices);
  });

  /// Writes the plan to a draft on the server and returns the draft.
  ///
  /// Each step is remembered right away. If the connection drops half way,
  /// saving again continues instead of adding services twice.
  Future<RequestDetail> save() async {
    final repository = ref.read(customerRepositoryProvider);
    RequestDetail saved;
    try {
      saved = await repository.saveDetails(state.toRequest());
    } on ApiException catch (error) {
      // The draft was deleted on another device: save it as a new one.
      if (!error.isNotFound || state.requestId == null) rethrow;
      _set(state.copyWith(requestId: () => null));
      saved = await repository.saveDetails(state.toRequest());
    }
    _set(state.copyWith(requestId: () => saved.id));

    final wanted = {for (final item in state.items) item.savedId};
    for (final old in saved.items) {
      if (!wanted.contains(old.id)) await repository.removeItem(old.id);
    }
    for (final item in state.items) {
      final exists = saved.items.any((row) => row.id == item.savedId);
      final first = item.first?.listingId;
      // The backend keeps the first listing it ever got as the estimate, so
      // a new first choice needs a new row.
      if (exists && item.savedFirstChoice == first) {
        await repository.updateItem(item.savedId!, item.toInput());
        continue;
      }
      if (exists) await repository.removeItem(item.savedId!);
      final known = {for (final row in saved.items) row.id};
      final next = await repository.addItem(saved.id, item.toInput());
      final id = next.items
          .where((row) => !known.contains(row.id))
          .firstOrNull
          ?.id;
      updateItem(
        item.key,
        (row) => row.copyWith(savedId: () => id, savedFirstChoice: () => first),
      );
      saved = next;
    }
    ref.read(topicProvider(Topic.requests).notifier).changed();
    return repository.request(saved.id);
  }

  Future<RequestDetail> send() async {
    final draft = await save();
    final sent = await ref.read(customerRepositoryProvider).submit(draft.id);
    clear();
    ref.read(topicProvider(Topic.requests).notifier).changed();
    return sent;
  }
}
