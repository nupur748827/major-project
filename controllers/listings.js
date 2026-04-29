const Listing = require("../models/listing");
const { listingSchema } = require("../schema.js");
const axios = require("axios");

// 🟢 INDEX
module.exports.index = async (req, res) => {
    let { category, search } = req.query;

    let query = {};

    if (category) {
        query.category = category;
    }

    if (search) {
        query.$or = [
            { title: { $regex: search, $options: "i" } },
            { location: { $regex: search, $options: "i" } },
            { country: { $regex: search, $options: "i" } }
        ];
    }

    let allListings = await Listing.find(query);
    res.render("listings/index.ejs", { allListings });
};

// 🟢 NEW FORM
module.exports.renderNewForm = (req, res) => {
    res.render("listings/new.ejs");
};

// 🟢 SHOW
module.exports.showListing = async (req, res) => {
    let { id } = req.params;

    const listing = await Listing.findById(id)
        .populate({ path: "reviews", populate: { path: "author" } })
        .populate("owner");

    if (!listing) {
        req.flash("error", "Listing you requested does not exist!");
        return res.redirect("/listings");
    }

    res.render("listings/show.ejs", { listing });
};

// 🟢 CREATE (FULL SAFE VERSION)
// 🟢 CREATE (STABLE + SAFE)
module.exports.createListing = async (req, res) => {
    try {

        // 🔐 login check
        if (!req.user) {
            req.flash("error", "You must be logged in!");
            return res.redirect("/login");
        }

        // 📸 image check
        if (!req.file) {
            req.flash("error", "Image upload failed!");
            return res.redirect("/listings/new");
        }

        let url = req.file.path;
        let filename = req.file.filename;

        // 🏠 create listing object
        const newListing = new Listing(req.body.listing);
        newListing.owner = req.user._id;
        newListing.image = { url, filename };

        // 🌍 GEOCODING (safe — never blocks listing)
        let lat = null;
        let lng = null;

        try {
            let response = await axios.get(
                "https://nominatim.openstreetmap.org/search",
                {
                    params: {
                        q: req.body.listing.location + ", India",
                        format: "json",
                        limit: 1
                    },
                    headers: {
                        "User-Agent": "wanderlust-app"
                    },
                    timeout: 5000
                }
            );

            if (response.data.length > 0) {
                lat = parseFloat(response.data[0].lat);
                lng = parseFloat(response.data[0].lon);
            }

        } catch (err) {
            console.log("Geo error:", err.message);
            // ❗ don't stop listing creation
        }

        // 📍 save coords (can be null — that's fine)
        newListing.lat = lat;
        newListing.lng = lng;

        // 💾 save listing
        await newListing.save();

        req.flash("success", "Listing created!");
        res.redirect("/listings");

    } catch (err) {
        console.log(err);
        req.flash("error", "Something went wrong!");
        res.redirect("/listings");
    }
};

// 🟢 EDIT FORM
module.exports.renderEditForm = async (req, res) => {
    let { id } = req.params;

    const listing = await Listing.findById(id);

    if (!listing) {
        req.flash("error", "Listing you requested does not exist!");
        return res.redirect("/listings");
    }

    let originalImageUrl = listing.image.url;
    originalImageUrl = originalImageUrl.replace("/upload", "/upload/h_300,w_250");

    res.render("listings/edit.ejs", { listing, originalImageUrl });
};

// 🟢 UPDATE
module.exports.updateListing = async (req, res) => {
    let { id } = req.params;

    let listing = await Listing.findByIdAndUpdate(id, {
        ...req.body.listing
    });

    if (req.file) {
        let url = req.file.path;
        let filename = req.file.filename;
        listing.image = { url, filename };
        await listing.save();
    }

    req.flash("success", "Listing updated!");
    res.redirect(`/listings/${id}`);
};

// 🟢 DELETE
module.exports.destroyListing = async (req, res) => {
    let { id } = req.params;

    await Listing.findByIdAndDelete(id);

    req.flash("success", "Listing Deleted!");
    res.redirect("/listings");
}